import type {
  SDKAssistantMessage,
  SDKPermissionDenial,
  SDKResultSuccess,
  SDKUserMessage,
} from "@anthropic-ai/claude-agent-sdk";
import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import {
  countQuestions,
  endsWithQuestion,
  fileWasRead,
  findOutOfBoundsLineCitations,
  runDeterministicChecks,
} from "./checks.ts";
import { exists, hashPaths, listFiles } from "./fs.ts";
import { formatTraceForJudge, stripForcedSkillPrefix } from "./grade.ts";
import {
  computePairedDelta,
  findCompatibleBaseline,
  summarizeGrades,
  type Grade,
  type RunRecord,
} from "./metrics.ts";
import { stagePlugins } from "./plugins.ts";
import { formatMatrixCell, formatPairedDelta } from "./report.ts";
import { RunStore, type Sample } from "./run-store.ts";
import * as Session from "./session.ts";
import type { EvalCase, EvalTarget } from "./targets.ts";

function assistantMsg(content: unknown[], parentToolUseId: string | null = null): SDKAssistantMessage {
  return {
    type: "assistant",
    message: { content } as SDKAssistantMessage["message"],
    parent_tool_use_id: parentToolUseId,
    uuid: "00000000-0000-0000-0000-000000000001",
    session_id: "sess-1",
  };
}

function userToolResultMsg(
  toolUseId: string,
  content: string,
  opts?: { isError?: boolean; toolUseResult?: unknown },
): SDKUserMessage {
  return {
    type: "user",
    message: {
      role: "user",
      content: [
        {
          type: "tool_result",
          tool_use_id: toolUseId,
          content,
          ...(opts?.isError ? { is_error: true } : {}),
        },
      ],
    },
    parent_tool_use_id: null,
    ...(opts?.toolUseResult !== undefined ? { tool_use_result: opts.toolUseResult } : {}),
  };
}

function okResult(resultText: string, denials: SDKPermissionDenial[] = []): SDKResultSuccess {
  return {
    type: "result",
    subtype: "success",
    duration_ms: 1000,
    duration_api_ms: 900,
    is_error: false,
    num_turns: 1,
    result: resultText,
    stop_reason: "end_turn",
    total_cost_usd: 0.01,
    usage: {} as SDKResultSuccess["usage"],
    modelUsage: {},
    permission_denials: denials,
    uuid: "00000000-0000-0000-0000-000000000002",
    session_id: "sess-1",
  };
}

function makeSession(opts?: {
  prompt?: string;
  messages?: Session.Session["turns"][number]["messages"];
  output?: string;
  denials?: SDKPermissionDenial[];
  error?: string;
}): Session.Session {
  return {
    turns: [
      {
        prompt: opts?.prompt ?? "Review this",
        messages: opts?.messages ?? [],
        result: opts?.error ? undefined : okResult(opts?.output ?? "Looks fine.", opts?.denials ?? []),
        ...(opts?.error ? { error: opts.error } : {}),
      },
    ],
  };
}

function makeSample(overrides: Partial<Sample> = {}): Sample {
  return {
    caseId: "case-1",
    trial: 1,
    category: "code",
    mode: "e2e",
    session: makeSession(),
    workspace: { changedFiles: [], diff: "" },
    verifyError: null,
    ...overrides,
  };
}

function makeGrade(overrides: Partial<Grade> = {}): Grade {
  return {
    caseId: "case-1",
    trial: 1,
    category: "code",
    activated: true,
    expectActivated: true,
    routingPass: true,
    checksPass: true,
    qualityPass: true,
    deterministicFailures: [],
    lineCitationErrors: [],
    judgeCostUsd: 0.01,
    words: 100,
    questionCount: 1,
    endsWithQuestion: true,
    costUsd: 0.01,
    ...overrides,
  };
}

function makeRunRecord(
  id: string,
  runOverrides: Partial<RunRecord["run"]>,
  grades: Grade[],
): RunRecord {
  return {
    run: {
      id,
      label: id,
      note: "",
      target: "write-for-people/skills/naming-things",
      mode: "e2e",
      systemPromptPreset: "claude_code",
      status: "complete",
      trials: 2,
      caseIds: [...new Set(grades.map((g) => g.caseId))],
      pluginsHash: "p1",
      datasetHash: "d1",
      model: "claude-opus-5-5",
      sdkVersion: "0.3.337",
      judgeHash: "j1",
      judgeModel: "claude-sonnet-5-5",
      ...runOverrides,
    },
    grades,
  };
}

describe("session views over native SDK messages", () => {
  it("extracts tool calls, results, denials, skills, thinking, and final text", () => {
    const session = makeSession({
      messages: [
        assistantMsg([
          { type: "thinking", thinking: "Check whether naming-things applies." },
          { type: "tool_use", id: "s1", name: "Skill", input: { skill: "write-for-people:naming-things" } },
          { type: "tool_use", id: "r1", name: "Read", input: { file_path: "sync.rb" } },
          { type: "tool_use", id: "b1", name: "Bash", input: { command: "rm -rf ." } },
        ]),
        userToolResultMsg("r1", "def sync; end"),
      ],
      denials: [{ tool_name: "Bash", tool_use_id: "b1", tool_input: { command: "rm -rf ." } }],
      output: "Final answer.",
    });

    assert.deepEqual(Session.invokedSkills(session), ["write-for-people:naming-things"]);
    assert.deepEqual(Session.thinkingBlocks(session), ["Check whether naming-things applies."]);
    assert.equal(Session.finalText(session), "Final answer.");

    const calls = Session.toolCalls(session);
    assert.equal(calls.length, 3);
    assert.equal(calls[1].result, "def sync; end");
    assert.equal(calls[1].denied, false);
    assert.equal(calls[2].denied, true);
    assert.equal(calls[2].isError, true);
  });

  it("compacts oversized tool_result content and drops duplicate tool_use_result", () => {
    const msg = userToolResultMsg("t1", "x".repeat(500), { toolUseResult: { huge: true } });
    const compact = Session.compactUserMessage(msg, 50);
    assert.equal("tool_use_result" in compact, false);
    const block = (compact.message.content as Array<{ content: string }>)[0];
    assert.equal(block.content.includes("[truncated 450 chars]"), true);
  });
});

describe("RunStore persistence boundary", () => {
  it("snapshots inputs, persists samples and versioned grades, and finds runs", async () => {
    const tmp = await mkdtemp(path.join(tmpdir(), "eval-store-"));
    try {
      const targetDir = path.join(tmp, "target");
      const sourceDir = path.join(tmp, "source");
      const resultsDir = path.join(tmp, "results");
      await mkdir(path.join(targetDir, "fixtures", "demo"), { recursive: true });
      await mkdir(sourceDir, { recursive: true });

      const sampleCase: EvalCase = {
        id: "01-demo",
        category: "concepts",
        prompt: "What should we call this?",
        fixture: "demo",
        expectActivated: true,
      };
      await writeFile(path.join(targetDir, "cases.jsonl"), JSON.stringify(sampleCase) + "\n", "utf8");
      await writeFile(path.join(targetDir, "fixtures", "demo", "a.ts"), "export const x = 1;\n", "utf8");
      await writeFile(path.join(targetDir, "judge.md"), "# Judge\n", "utf8");
      await writeFile(path.join(sourceDir, "SKILL.md"), "# Demo Skill\n", "utf8");

      const target: EvalTarget = {
        plugin: "demo",
        kind: "skills",
        name: "demo-skill",
        key: "demo/skills/demo-skill",
        sourcePath: path.join(sourceDir, "SKILL.md"),
        sourceDir,
        targetDir,
        resultsDir,
        casesPath: path.join(targetDir, "cases.jsonl"),
        judgePath: path.join(targetDir, "judge.md"),
        fixturesDir: path.join(targetDir, "fixtures"),
        cases: [sampleCase],
      };

      const store = new RunStore(resultsDir);
      const run = await store.create(target, {
        label: "initial-check",
        note: "test run",
        mode: "e2e",
        trials: 1,
        caseIds: ["01-demo"],
        sdkVersion: "0.3.337",
        model: "claude-opus-5-5",
      });

      // Mutate live cases after creation to verify resolveInputs reads the snapshot.
      await writeFile(
        path.join(targetDir, "cases.jsonl"),
        JSON.stringify({ ...sampleCase, prompt: "MUTATED" }) + "\n",
        "utf8",
      );
      const inputs = await store.resolveInputs(run.id, target);
      assert.equal(inputs.cases[0].prompt, "What should we call this?");

      await store.appendSample(run.id, makeSample({ caseId: "01-demo" }));
      const samples = await store.loadSamples(run.id);
      assert.equal(samples.length, 1);

      const pass = await store.beginGradePass(run.id, "judgehash123");
      const grade = makeGrade({ caseId: "01-demo" });
      await pass.append(grade);
      await pass.finalize([grade]);
      assert.equal((await store.loadGrades(run.id)).length, 1);
      assert.equal(await exists(path.join(store.runDir(run.id), pass.relPath)), true);

      const found = await store.find("initial-check");
      assert.equal(found.id, run.id);
    } finally {
      await rm(tmp, { recursive: true, force: true });
    }
  });
});

describe("fileWasRead", () => {
  it("recognizes wildcard Bash reads from tool results", () => {
    const calls: Session.ToolCallView[] = [
      {
        id: "t1",
        name: "Bash",
        input: { command: "head -40 docs/models/*" },
        result: "==> docs/models/README.md <==\n# Domain Concepts",
        isError: false,
        denied: false,
        parentToolUseId: null,
      },
    ];
    assert.equal(fileWasRead(calls, "README.md"), true);
  });

  it("counts nested child Read calls, not prose mentions in Task/Agent results", () => {
    const proseOnly: Session.ToolCallView[] = [
      {
        id: "a1",
        name: "Task",
        input: { prompt: "Find callers" },
        result: "I did not inspect billing/webhook_handler.ts.",
        isError: false,
        denied: false,
        parentToolUseId: null,
      },
    ];
    assert.equal(fileWasRead(proseOnly, "billing/webhook_handler.ts"), false);

    const childRead: Session.ToolCallView[] = [
      ...proseOnly,
      {
        id: "r1",
        name: "Read",
        input: { file_path: "/tmp/work/billing/webhook_handler.ts" },
        result: "export async function handleBillingWebhook() {}",
        isError: false,
        denied: false,
        parentToolUseId: "a1",
      },
    ];
    assert.equal(fileWasRead(childRead, "billing/webhook_handler.ts"), true);
  });

  it("rejects bare directory listings and matches globbed cat even with content results", () => {
    const lsOnly: Session.ToolCallView[] = [
      {
        id: "b1",
        name: "Bash",
        input: { command: "ls -la && find . -type f" },
        result: "-rw-r--r-- 1 u u 100 shard_client.ts\n./shard_client.ts",
        isError: false,
        denied: false,
        parentToolUseId: null,
      },
    ];
    assert.equal(fileWasRead(lsOnly, "shard_client.ts"), false);

    const lsAndGrepMiss: Session.ToolCallView[] = [
      {
        id: "b2",
        name: "Bash",
        input: { command: "ls -la && grep -rn foo ." },
        result: "-rw-r--r-- 1 u u 100 shard_client.ts\n./gateway.ts:1:foo",
        isError: false,
        denied: false,
        parentToolUseId: null,
      },
    ];
    assert.equal(fileWasRead(lsAndGrepMiss, "shard_client.ts"), false);
    assert.equal(fileWasRead(lsAndGrepMiss, "gateway.ts"), true);

    const globCatWithResult: Session.ToolCallView[] = [
      {
        id: "b3",
        name: "Bash",
        input: { command: "cat sync/*.py" },
        result: "def sync_prices(): pass\ndef sync_inventory(): pass",
        isError: false,
        denied: false,
        parentToolUseId: null,
      },
    ];
    assert.equal(
      fileWasRead(globCatWithResult, "sync/prices.py", {
        fixtureFilePaths: ["sync/catalog.py", "sync/prices.py", "sync/inventory.py"],
      }),
      true,
    );
  });

  it("recognizes wildcard Bash reads without results via fixture paths", () => {
    const calls: Session.ToolCallView[] = [
      {
        name: "Bash",
        input: { command: "head -40 docs/models/*" },
        isError: false,
        denied: false,
        parentToolUseId: null,
      },
    ];
    assert.equal(
      fileWasRead(calls, "README.md", {
        fixtureFilePaths: ["docs/models/README.md", "docs/models/subscription.md"],
      }),
      true,
    );
  });

  it("does not count filenames mentioned only in Bash description", () => {
    const calls: Session.ToolCallView[] = [
      {
        id: "t1",
        name: "Bash",
        input: { command: "ls docs/models", description: "Check if README.md exists" },
        result: "subscription.md",
        isError: false,
        denied: false,
        parentToolUseId: null,
      },
    ];
    assert.equal(fileWasRead(calls, "README.md"), false);
  });

  it("rejects denied or errored tool calls", () => {
    const calls: Session.ToolCallView[] = [
      {
        id: "t-denied",
        name: "Bash",
        input: { command: "cat docs/models/README.md" },
        isError: true,
        denied: true,
        parentToolUseId: null,
      },
      {
        id: "t-err",
        name: "Read",
        input: { file_path: "/tmp/x/docs/models/README.md" },
        isError: true,
        denied: false,
        parentToolUseId: null,
      },
    ];
    assert.equal(fileWasRead(calls, "README.md"), false);
  });

  it("recognizes Read tool by basename", () => {
    const calls: Session.ToolCallView[] = [
      {
        id: "t1",
        name: "Read",
        input: { file_path: "/tmp/work/docs/models/README.md" },
        isError: false,
        denied: false,
        parentToolUseId: null,
      },
    ];
    assert.equal(fileWasRead(calls, "README.md"), true);
  });
});

describe("runDeterministicChecks and near-miss reporting", () => {
  it("catches errors and forbidden edits on near-miss cases without expected", () => {
    const nearMiss: EvalCase = {
      id: "21-near-miss-symbol-lookup",
      category: "near-miss",
      prompt: "What is the exported function name?",
      expectActivated: false,
    };
    const failures = runDeterministicChecks(
      nearMiss,
      makeSample({
        session: makeSession({ error: "budget exceeded" }),
        workspace: { changedFiles: ["billing.go"], diff: "" },
      }),
    );
    assert.equal(failures.length, 2);

    const cell = formatMatrixCell([
      makeGrade({
        caseId: nearMiss.id,
        activated: false,
        expectActivated: false,
        routingPass: true,
        checksPass: false,
        qualityPass: null,
        deterministicFailures: failures,
      }),
    ]);
    assert.equal(cell, "CHK✖ 1/1");
  });
});

describe("judge blinding and tool trace", () => {
  it("hides Skill calls and includes denied status and results", () => {
    const session = makeSession({
      messages: [
        assistantMsg([
          { type: "tool_use", id: "s1", name: "Skill", input: { skill: "write-for-people:naming-things" } },
          { type: "tool_use", id: "b1", name: "Bash", input: { command: "node --test order.test.ts" } },
          { type: "tool_use", id: "b2", name: "Bash", input: { command: "rm -rf /tmp/x" } },
        ]),
        userToolResultMsg("b1", "ok 1 - formats order status"),
      ],
      denials: [{ tool_name: "Bash", tool_use_id: "b2", tool_input: { command: "rm -rf /tmp/x" } }],
    });
    const trace = formatTraceForJudge(session);
    assert.equal(trace.includes("Skill"), false);
    assert.equal(trace.includes("naming-things"), false);
    assert.equal(trace.includes("ok 1 - formats order status"), true);
    assert.equal(trace.includes("[DENIED]"), true);
  });

  it("strips forced skill slash prefix from prompts", () => {
    assert.equal(
      stripForcedSkillPrefix("/write-for-people:naming-things Review this", {
        plugin: "write-for-people",
        name: "naming-things",
      }),
      "Review this",
    );
  });
});

describe("findOutOfBoundsLineCitations", () => {
  it("flags out-of-bounds citations and ignores valid ones or URLs", () => {
    const counts = new Map([
      ["sync.rb", 12],
      ["renewal.rb", 11],
    ]);
    const output =
      "See sync.rb:4-12 and renewal.rb:20 (and ignore https://example.com:8080/renewal.rb:99).";
    const errs = findOutOfBoundsLineCitations(output, counts);
    assert.deepEqual(errs, ["renewal.rb:20 (file has 11 lines)"]);
  });
});

describe("baseline compatibility, numeric metrics, and paired W/T/L", () => {
  it("rejects mismatched cohorts, models, presets, and judges", () => {
    const candidate = makeRunRecord("cand", { mode: "e2e" }, [
      makeGrade({ caseId: "01", trial: 1, qualityPass: true }),
      makeGrade({ caseId: "02", trial: 1, qualityPass: false }),
    ]);
    const nearMissOnlyBase = makeRunRecord("base-nm", { mode: "baseline" }, [
      makeGrade({ caseId: "21-nm", trial: 1, qualityPass: null }),
    ]);
    const wrongPresetBase = makeRunRecord(
      "base-legacy",
      { mode: "baseline", systemPromptPreset: "minimal" },
      [
        makeGrade({ caseId: "01", trial: 1, qualityPass: false }),
        makeGrade({ caseId: "02", trial: 1, qualityPass: false }),
      ],
    );
    const wrongModelBase = makeRunRecord(
      "base-model",
      { mode: "baseline", model: "claude-sonnet-5-5" },
      [
        makeGrade({ caseId: "01", trial: 1, qualityPass: false }),
        makeGrade({ caseId: "02", trial: 1, qualityPass: false }),
      ],
    );
    const wrongPermBase = makeRunRecord(
      "base-perm",
      { mode: "baseline", permissionMode: "auto" },
      [
        makeGrade({ caseId: "01", trial: 1, qualityPass: false }),
        makeGrade({ caseId: "02", trial: 1, qualityPass: false }),
      ],
    );
    const wrongBudgetBase = makeRunRecord(
      "base-budget",
      { mode: "baseline", maxBudgetUsd: 1.0 },
      [
        makeGrade({ caseId: "01", trial: 1, qualityPass: false }),
        makeGrade({ caseId: "02", trial: 1, qualityPass: false }),
      ],
    );

    assert.equal(
      findCompatibleBaseline(candidate, [
        nearMissOnlyBase,
        wrongPresetBase,
        wrongModelBase,
        wrongPermBase,
        wrongBudgetBase,
        candidate,
      ]),
      null,
    );
  });

  it("prefers leave-one-out baseline and computes numeric metrics and paired W/T/L", () => {
    const baseNone = makeRunRecord(
      "base-none",
      { mode: "baseline", baselineScope: "no-plugins" },
      [
        makeGrade({ caseId: "01", trial: 1, qualityPass: false }),
        makeGrade({ caseId: "02", trial: 1, qualityPass: true }),
        makeGrade({ caseId: "03", trial: 1, qualityPass: true }),
      ],
    );
    const baseLoo = makeRunRecord(
      "base-loo",
      { mode: "baseline", baselineScope: "leave-one-out" },
      [
        makeGrade({ caseId: "01", trial: 1, qualityPass: false }),
        makeGrade({ caseId: "02", trial: 1, qualityPass: true }),
        makeGrade({ caseId: "03", trial: 1, qualityPass: false }),
      ],
    );
    const candidate = makeRunRecord("cand", { mode: "e2e" }, [
      makeGrade({ caseId: "01", trial: 1, qualityPass: true }),
      makeGrade({ caseId: "02", trial: 1, qualityPass: true }),
      makeGrade({ caseId: "03", trial: 1, qualityPass: false }),
    ]);

    const matched = findCompatibleBaseline(candidate, [baseLoo, baseNone, candidate]);
    assert.equal(matched?.run.id, "base-loo");

    const delta = computePairedDelta(candidate.grades, matched!.grades);
    assert.deepEqual(delta, {
      deltaPp: 33,
      wins: 1,
      ties: 2,
      losses: 0,
      cases: 3,
    });
    assert.equal(formatPairedDelta(delta!), "+33pp (1W/2T/0L)");

    const summary = summarizeGrades(candidate.grades);
    assert.equal(summary.quality.passedTrials, 2);
    assert.equal(summary.quality.totalTrials, 3);
    assert.equal(summary.routing.recall, 1);
  });
});

describe("hashing, workspace filtering, staging, and text proxies", () => {
  it("hashes identically across different root directories and changes with extra", async () => {
    const rootA = await mkdtemp(path.join(tmpdir(), "eval-hash-a-"));
    const rootB = await mkdtemp(path.join(tmpdir(), "eval-hash-b-"));
    try {
      await writeFile(path.join(rootA, "judge.md"), "rubric v1\n", "utf8");
      await writeFile(path.join(rootB, "judge.md"), "rubric v1\n", "utf8");
      const hA = await hashPaths([path.join(rootA, "judge.md")], {
        rootDir: rootA,
        extra: ["judgeModel:sonnet"],
      });
      const hB = await hashPaths([path.join(rootB, "judge.md")], {
        rootDir: rootB,
        extra: ["judgeModel:sonnet"],
      });
      const hOtherModel = await hashPaths([path.join(rootA, "judge.md")], {
        rootDir: rootA,
        extra: ["judgeModel:opus"],
      });
      assert.equal(hA, hB);
      assert.notEqual(hA, hOtherModel);
    } finally {
      await rm(rootA, { recursive: true, force: true });
      await rm(rootB, { recursive: true, force: true });
    }
  });

  it("ignores .git and node_modules in listFiles", async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "eval-list-"));
    try {
      await mkdir(path.join(dir, ".git", "objects"), { recursive: true });
      await mkdir(path.join(dir, "node_modules", "pkg"), { recursive: true });
      await mkdir(path.join(dir, "src"), { recursive: true });
      await writeFile(path.join(dir, ".git", "objects", "pack"), Buffer.from([0, 1, 2]));
      await writeFile(path.join(dir, "node_modules", "pkg", "index.js"), "x");
      await writeFile(path.join(dir, "src", "app.ts"), "export const x = 1;\n");
      assert.deepEqual(await listFiles(dir), ["src/app.ts"]);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("stages leave-one-out plugins excluding only the target skill", async () => {
    const { plugins, cleanup } = await stagePlugins({
      exclude: { plugin: "write-for-people", kind: "skills", name: "naming-things" },
    });
    try {
      assert.equal(plugins.length >= 3, true);
      const wfp = plugins.find((p) => p.path.endsWith("write-for-people"));
      assert.ok(wfp);
      assert.equal(await exists(path.join(wfp.path, "skills", "naming-things")), false);
      assert.equal(await exists(path.join(wfp.path, "skills", "plain-writing", "SKILL.md")), true);
    } finally {
      await cleanup();
    }
  });

  it("computes question proxies accurately", () => {
    assert.equal(countQuestions("Is this A? Or B?\n```\nfoo ? bar\n```"), 2);
    assert.equal(endsWithQuestion("Short answer.\n\n**Which one is happening?**"), true);
    assert.equal(endsWithQuestion("Short answer. Done."), false);
  });
});
