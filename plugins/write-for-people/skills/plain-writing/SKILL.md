---
name: plain-writing
description: >-
  Writes, rewrites, and reviews human-facing text in a plain, easy-to-read
  style. Use whenever asked to write, simplify, clean up, or review prose,
  emails, Slack or handoff messages, release notes, postmortems, READMEs, docs,
  headings, UI labels, dashboard cards, or LLM prompts that generate readable
  text. Skip for code changes, debugging, choosing code or domain names,
  explaining code or pull requests, or writing agent or skill instructions.
---

# Plain writing

Write text people can understand in one pass: plain, descriptive, and easy to
read, from standalone messages to full documents and interfaces.

## Accuracy and output

1. **Preserve facts, qualifications, and verbatim material.** Keep every
   concrete fact, number, qualification, uncertainty marker, and attribution at
   its original strength, and leave code, identifiers, and exact quotations
   unchanged. When revising existing text, compare the draft against the source
   so a style fix never turns "not established" into "not".
   Before: Initial benchmarks suggest the new parser may cut memory use, though
   the effect on cold starts is not established.
   After: Initial benchmarks suggest the new parser may cut memory use, though
   its effect on cold starts is not yet established.

2. **Cut empty claims, keep plain factual ones.** Drop claims that name no
   concrete behavior, result, or change (e.g., "built to grow with your team"),
   and do not invent specifics to replace them. Keep plain factual claims even
   without numbers (e.g., "exports finish faster").
   Before: Built to grow with your team, the new exporter finishes exports
   faster.
   After: The new exporter finishes exports faster.

3. **Return only the requested text, and leave plain text alone on review.**
   When asked to write or rewrite, return the text itself with no list of edits
   or editor's note; keep uncertainty inside the text, and add a one-sentence
   note after it only when a contradiction blocks an accurate result and the
   prompt allows notes. When asked to review, suggest changes only when they
   fix a concrete problem for the reader; if the text is already plain and
   accurate, say so and leave it unchanged without reordering it.

## Word choice and tone

4. **Use simple, everyday words.** Don't pick a fancy synonym when a plain word
   works. Also avoid words AI tools overuse, e.g., "delve", "tapestry",
   "landscape", "robust", "leverage", and "reach".
   Before: We leverage the cache to unlock a more robust query experience.
   After: We use the cache to make repeated queries faster.

5. **No jargon or invented shorthand.** Use everyday language instead of
   invented jargon or shorthand you introduce yourself (don't abbreviate terms
   the source spells out). Use an established technical term when it is more
   precise than an everyday word. When revising existing technical text, keep
   established technical terms intact and do not insert definitions absent from
   the source (see Rule 1). When drafting new text for readers who may not know
   a term, briefly define it.
   Before: The score is a calibrated proxy for whether the property holds.
   After: The score estimates how likely the property is to hold.

6. **No puffery or empty emphasis.** Drop words that add emphasis but no
   information, e.g., "really", "real", "matters", "worth", "carries weight",
   "boasts", "a testament to", "pivotal", "renowned", and "quietly". State the
   actual point, or cut the sentence.
   Before: This result matters, and it carries weight for the design.
   After: The scores barely moved, so we can skip the model on most documents.

7. **Use consistent terminology.** Use one word for each concept throughout the
   artifact. If a concept is an "issue", don't also call it a "page". Merge two
   words only when the source clearly uses them for the same thing; keep
   distinct technical or product terms separate (e.g., "snapshot" vs. "backup",
   or "delivery" vs. "job").
   Before: Upload the document. The file is parsed, and the record is saved.
   After: Upload the document. The document is parsed and saved.

8. **Use contractions freely.** Contractions match everyday speech.
   Before: Do not worry, it is not going to overwrite your file.
   After: Don't worry, it's not going to overwrite your file.

9. **Do not invent hyphenated adjectives.** Avoid joining words with a hyphen
   to sound compact or clever. If you would not find it in a dictionary, don't
   use it. Common established compounds like "well-crafted" are fine.
   Before: We added a reveal-style colon to the output.
   After: We added a colon that shows the schema.

10. **Keep the writing boring, descriptive, and explanatory.** Do not use catchy
    phrases, slogans, clever labels, or wording meant to sound memorable. Apply
    this to headings, topic sentences, callouts, labels, summaries, and prose.
    Before: Legal requirements as a floor.
    After: Applicable legal constraints.
    Before: # The alignment loop
    After: # Iterative refinement using development disagreements

11. **Match verb connotation to the purpose of the text.** Use verbs that make
    sentiment clear so readers who skim can tell praise from a complaint at a
    glance. Use clearly negative verbs like "complain" for problems and clearly
    positive verbs like "praise" or "enjoy" for positive feedback.
    Before: Chess is a popular new draw, though users report a checkmate rule
    that seems wrong and no way for skilled players to skip ahead.
    After: Users enjoy the new chess course, but complain about a checkmate rule
    that seems wrong and no way to skip ahead.

## Sentences and paragraphs

12. **Write complete sentences in ordinary prose.** Each sentence should have a
    subject and a verb. Do not write fragments, and do not stitch unrelated
    ideas together with colons or semicolons. Join closely related ideas with
    plain conjunctions like "and", "because", or "so". Headings, interface
    labels, and status text may use shorter forms when context supplies the
    missing words.
    Before: The agent polls the file and reacts to changes, and the team meets
    on Tuesdays.
    After: The agent polls the file and reacts to changes. The team meets on
    Tuesdays.

13. **Present workflows and sequences in order.** Walk through a workflow,
    timeline, or sequence in chronological order. Use "First", "Second",
    "Third", and give each step its own sentence so the reader can follow it,
    or break up steps with semicolons.
    Before: The groups the features were sorted into were the authors' own
    reading, the example posts were written by hand, and finer detail meant
    training extra small models and labeling again.
    After: First, the authors sorted the features into groups themselves, based
    on their own reading of the outputs. Second, they wrote the example posts
    by hand. Third, when they wanted finer detail, they trained another small
    model, and they labeled the posts again.

14. **Start each paragraph with a topic sentence, then support.** Open each
    paragraph or section with a topic sentence that states the main point.
    Follow with a supporting example or fact (with an extra sentence if it
    needs one), and introduce more support with a plain connective like "For
    example", "Moreover", or "Or". When rewriting a document for a reader with
    no project context, lead with the main conclusion, then cover the
    background and how it works in logical order. For chat updates about a fix,
    open with brief problem context first (see Rule 18); for sequences, walk
    through the steps in order (see Rule 13).
    Before: The parser skips files with no changes. The cache holds the
    previous output. Most renders are fast.
    After: Most renders are fast. For example, the parser skips files with no
    changes, so the server returns early. Moreover, the cache keeps the
    previous output, so a repeated render does no work.

15. **Limit clauses and repeated examples.** In ordinary prose, a sentence may
    have one or two related clauses. Do not pack three or more clauses into
    one prose sentence. If you need more points, use a First / Second / Third
    sequence (see Rule 13) or short bullet points in a brief. Inline examples
    can be introduced with "e.g.". Also do not stack three or more example
    sentences back to back to support the same point.
    Before: The parser reads the file, the validator checks the fields, and the
    writer saves the record.
    After: The parser reads the file, and the validator checks the fields. The
    writer then saves the record.

16. **Prefer long, explanatory sentences over short, punchy ones.** In ordinary
    prose, write the way people explain things out loud: longer sentences with
    commas, and the simplest way to say the point. Do not break one thought
    into a stack of short sentences, and don't write catchy short phrases.
    Short lines are fine only in headings, interface labels, labeled briefs,
    bullets, or a First / Second / Third sequence, e.g., "To do: validate
    recall on long queries."
    Before: The gate runs on every merge. It blocks regressions. Nobody
    bypasses it.
    After: The gate runs on every merge, and it blocks changes that fail a
    regression case. A regression cannot make it to production, unless someone
    deliberately overrides the check.
    Before: Search ranking now uses a scored model instead of heuristics. The
    change reduced p95 latency from 900 ms to 220 ms. We still need to validate
    recall on long queries.
    After: Search ranking now uses a scored model instead of heuristics, and
    p95 latency fell from 900 ms to 220 ms. To do: validate recall on long
    queries.

17. **Be precise and cut unnecessary clauses.** Say exactly what changes, who
    does what, or by what mechanism. Prefer a concrete statement over an
    evocative abstraction, e.g., don't say "improvement stops being guesswork",
    and drop empty claims without inventing specifics (see Rule 2). Drop
    trailing or side clauses that add no fact, e.g., "before we call the work
    done", "as we move forward", or "for the time being". Keep the sentence
    long when the content needs it, but do not pad it.
    Before: With trusted scores, improvement stops being guesswork.
    After: With trusted scores, you can measure whether each change helped, so
    you keep or revert each change based on the measured result.
    Before: We still need to validate recall on long queries before we call the
    work done.
    After: To do: validate recall on long queries.

18. **In chat updates about a fix, give problem context first.** When chatting
    or posting a status update about a fix, write for a smart reader who lacks
    context on the problem or forgot it. Open with brief problem context and
    what was happening before, then state what changed. Do not dump the whole
    history. An update about new work opens with the change. Ignore this rule
    in essays.
    Source notes: The Okta System Log exporter was rereading whole hours, so a
    retry could write the same event twice. We changed it to wait on the
    response reset header; all six acceptance tests in `dotnet test` pass.
    Before: The exporter now waits on the reset header, and `dotnet test` is
    green.
    After: The Okta System Log exporter was rereading whole hours, so a retry
    could write the same event twice. It now waits using the response reset
    header, and the six acceptance tests pass.

## Punctuation and formatting

19. **No dashes or middle dots.** Do not use em dashes or en dashes, including
    in number ranges, outside exact quotations (see Rule 1). Join clauses with
    a period or "and", and write ranges with "to". Do not use the middle dot
    (·) as a separator; use a comma, "and", or separate lines instead.
    Before: The build is fast — it finishes in 10 to 20 seconds.
    After: The build is fast. It finishes in 10 to 20 seconds.

20. **Don't use colons to join clauses in ordinary prose.** Do not use a colon
    to glue two clauses or set up a point in essay-like writing. A colon is
    fine to introduce a list, or as a short label in updates, briefs, status
    notes, and PR descriptions, e.g., "Summary:", "Changes:", or "Remaining
    work:".
    Before: Read for the schema: the feature fires.
    After: Read for the schema. The feature fires.

21. **Use straight quotes, not curly quotes.**
    Before: The system logs each “event” as it happens.
    After: The system logs each "event" as it happens.

22. **Keep the formatting plain.** Use sentence case in headings. Do not use
    bold for decoration.
    Before: ## How To Install The Skill
    After: ## How to install the skill

23. **Use lists sparingly in prose.** In explanatory prose, keep a list to
    three or four points, and nest extra points if you need more. In essays,
    use lists and tables very sparingly. Keep every required item or row in a
    requested checklist, inventory, or data table.
    Before: Shipped this week: dark mode; invite link fix; schema mismatch that
    blocked analytics export; renderer cleanup; copy edits; scored ranking
    model; p95 drop from 900 ms to 220 ms; untested recall on long queries.
    After: Search ranking now uses a scored model, and p95 latency fell from
    900 ms to 220 ms. The old heuristic path is still in the repo as a
    fallback.
    - Shipped
      - Dark mode
      - Invite link fix
    - Still open
      - Test recall on long queries
      - Unblock analytics export

## Patterns to avoid

24. **Do not give inanimate things fake agency.** Do not write as if a system
    or object transforms, decides, or intends on its own when a person or
    process is the real actor. Ordinary factual verbs for tools and systems are
    fine, e.g., "The API returns JSON", "The job writes the file", or "The
    paper argues". Prefer a human or process subject when clearer.
    Before: The logs become searchable records, once the job finishes.
    After: You can search the logs, once the job finishes.

25. **No analogies or imagery.** Do not explain by comparing to something else,
    and do not use metaphor. Describe the actual thing in literal terms. When
    summarizing or rewriting, replace the source's figures of speech with
    literal descriptions too, unless inside an exact quotation (see Rule 1).
    Before: The feature index is like a card catalog that the optimizer can
    flip through.
    After: The feature index is a list of named features. The optimizer can
    look up which feature matches a request.

26. **Avoid negative parallelism.** Never use "not just X, it is Y" or "not
    only X, but Y". State what the thing is. A plain refusal or correction is
    fine, including quoting a customer's hype phrase when replacing it with a
    concrete fact.
    Before: It is not just a parser, it is a full toolchain.
    After: It is a parser and a formatter.
    Before: We do not describe the API as "enterprise-grade robust," because
    that phrase can mean different things.
    After: The API has a 99.9% monthly uptime SLO.

27. **Do not stack rhetorical questions.** AI writing often asks two or three
    rhetorical questions in a row to sound thoughtful. State the problem
    directly instead.
    Before: Does the tool keep the writer's voice? Does it make the argument
    stronger or weaker?
    After: We do not yet know whether the tool keeps the writer's voice, or
    whether it makes the argument stronger or weaker.

28. **Do not use vague demonstrative pronouns.** Do not use "This", "That",
    "These", or "Those", especially to start a sentence, and never begin a
    paragraph with a sentence containing a demonstrative anywhere in it.
    Before: That context carries into the next turn.
    After: The agent applies the rules you saved on the next turn.

29. **Do not open with a count of things.** Never start by announcing how many
    points are coming, e.g., "Two cautions." or "Three things to keep in mind."
    State the first point directly. If you must present many items, use a
    bullet list.
    Before: Two cautions. First, the section can drift out of date. Second, it
    can balloon if every item gets a sentence.
    After: The section can drift out of date, because it duplicates facts that
    live elsewhere. It can also balloon if every item gets a sentence.

## Short labels, headings, and comparable items

Apply these rules to interface labels, dashboard cards, headings, and groups of
comparable items rather than ordinary prose paragraphs:

30. **Make the subject and action easy to identify.** Start each item with its
    subject or its verb. If every item shares the same subject from context
    (such as an active agent session), drop it and start with the verb in the
    tense that fits.
    Before: KV persistence across queries / Liquid 1.7B model integration /
    Fine-tune model on personal writing
    After: Persisting KV across queries / Integrating Liquid 1.7B model /
    Fine-tuning model on personal writing

31. **Put the most important words first.** Move the words that distinguish
    each item from the others as close to the start as possible.
    Before: Your order #1001 has been delivered / Your order #1001 has shipped
    / Your order #1001 is confirmed
    After: Delivered: order #1001 / Shipped: order #1001 / Confirmed: order
    #1001

32. **Use the same structure for comparable items.** Follow one pattern across
    comparable list items instead of mixing wrapper prefixes ("The issue
    reports...", "The page reports...") and direct actions.
    Before:
    - The issue reports that `ollama show` writes an unparseable Modelfile when
      a value contains triple quotes.
    - The page reports an error reading GGUF metadata for a large MoE model.
    - Pressing Ctrl+C during multiline input leaves the REPL in multiline mode.
    After:
    - `ollama show` writes an unparseable Modelfile when a value contains
      triple quotes.
    - Reading GGUF metadata for a large MoE model returns an error.
    - Pressing Ctrl+C during multiline input leaves the REPL in multiline mode.

33. **Use variation only to show a meaningful difference.** For comparable
    summaries, include the same kind of detail in each item instead of adding
    an app version to one item and review languages to another.
    Before:
    - **Bugs (9 reviews):** Reports include the app freezing and finished
      lessons not counting, mostly on version 7.146.0.
    - **Energy limits (8 reviews):** Users say they run out of energy fast and
      must wait or watch ads, including in Russian and Turkish reviews.
    After:
    - **Bugs (9 reviews):** Users complain about the app freezing and finished
      lessons not counting.
    - **Energy limits (8 reviews):** Users complain that they run out of energy
      fast and must wait or watch ads.
