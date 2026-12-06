# Workflow Snapshot Design (Draft)

## Problem

Our ETL pipelines process millions of rows across 6–10 stages and take up to 4 hours per run.
Today, when a worker crashes in stage 7, the whole run restarts from stage 1. At the same time,
data engineers debugging bad outputs have no way to inspect or diff the state a run saw halfway
through execution.

## Proposal

Introduce a persisted `WorkflowSnapshot` record written at stage boundaries.

- **Recovery:** If a worker dies or gets preempted, the orchestrator loads the latest
  `WorkflowSnapshot` and resumes execution from the next unfinished stage instead of redoing
  completed work.
- **Debugging & audit:** Operators can list historical `WorkflowSnapshot` records for a run,
  compare two runs side by side, and inspect the exact intermediate state at any past stage.

## Open details

Retention policy, storage backend (S3 vs. Postgres), and payload format are still undecided.
