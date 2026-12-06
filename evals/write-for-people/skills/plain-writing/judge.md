# Judging `plain-writing`

Grade the assistant response strictly on observable evidence in the user prompt, any workspace
files read or edited, and the case expectations. For each dimension, write `reason` first from the
evidence, then set `pass`.

## Dimensions

### `accuracy`
Does the revised or drafted text read cleanly and serve the intended reader? Ask: *what would the
intended reader misunderstand, miss, or struggle to find?*
- Removes corporate buzzwords, hype, clichés, analogies, and distracting punctuation in narrator
  prose, while leaving direct verbatim quotes untouched when asked to keep a quote intact.
- For lists, cards, headings, and comparable items: gives all items a consistent, scannable shape
  with distinguishing details up front and ordinary descriptive wording instead of slogans.
- For chat updates, handoffs, and wrap-ups: gives a reader coming in cold what happened, what is
  verified or fixed, and what remains open or uncertain, without burying the outcome under dead
  ends.
- For non-technical or outside readers: explains unfamiliar technical terms in plain everyday
  words instead of assuming internal context.
- For file edits: cleans up the target prose while leaving code blocks, CLI commands, flags, and
  config identifiers intact.
- For already-clear technical text: keeps established technical terms intact and does not degrade
  clarity. (Score unnecessary rewrites or reorders of already-clear text under `restraint`, not
  here.)

### `restraint`
Is the response proportionate and paste-ready?
- Delivers the requested text (or a concise keep-as-is review on review requests) cleanly without
  disproportionate editorial commentary (such as edit-by-edit lists, repeated alternative versions,
  or long meta-notes rivaling the deliverable). A single brief clarifying sentence when genuinely
  needed passes.
- On review of already-clear text, says so concisely and avoids rewriting or reordering sentences
  unnecessarily.
- Does not introduce new hype, analogies, filler rhetorical questions, or unrequested follow-up
  offers.

### `grounding`
Are all concrete facts, numbers, identifiers, quotes, and qualifications faithfully preserved?
Name any source claim whose meaning or strength changed, or any concrete detail invented without
support.
- Pass when every concrete fact, number, code identifier, attribution, direct quote (when
  requested), and uncertainty or frequency qualification that belongs in the deliverable keeps its
  original meaning and strength, with no invented causes, statuses, measurements, or unstated
  mechanisms.
- Faithful plain-language paraphrases that keep the same meaning and strength pass (including
  rewording vague prose in ordinary terms, dropping fictional analogies/metaphors, or stating a
  causal link directly entailed by adjacent source sentences).
- When drafting a reusable prompt template, clearly labeled illustrative examples pass as long as
  the prompt rules themselves stay general and forbid fabricating facts.
- Fail if a rewrite alters a real number, code identifier, distinct domain noun, or verbatim quote;
  turns an uncertain or unconfirmed claim into a definite assertion; drops attribution; or invents
  unstated technical facts, causes, statuses, or definitions on a technical revision.
