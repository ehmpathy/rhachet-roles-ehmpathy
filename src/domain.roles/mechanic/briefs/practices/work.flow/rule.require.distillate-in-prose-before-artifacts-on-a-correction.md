# tldr

## severity: blocker

a correction changes your model before it changes any file. when the decider corrects a model, a
term, or a frame, restate the corrected model in a few lines of prose and get a confirm. only then
write artifacts. a plain fix (a typo, a named line) is exempt.

---
---
---

# deets

## .the two polarities

- **require**: on a correction of a model, term, or frame, a short prose restatement goes up first,
  and the artifacts follow its confirm
- **forbid**:
  - artifacts written on a fresh correction ahead of a confirm
  - a batch of files offered as the restatement
  - a correction of the model answered with edits to the files

## .why

- **artifacts written at once carry the next wrong read.** the correction moved the model; the
  files only show where it moved to, and the first read of that is often off
- **the decider then corrects the files, not the model.** each round cures a symptom, and the model
  stays wrong
- **a restatement costs one reply.** a batch of files costs a round of review per wrong read

## .the test

did the decider correct a model, a term, or a frame? yes → restate it in prose and wait on the
confirm. no (a typo, a named line) → fix it.

## .example

surf school. the owner says "packs are summed, not picked". 👎 the desk rewrites four forms at
once. 👍 the desk says "so: a surfer gets a lesson while his live packs, summed, have one. confirm?"
and rewrites the forms after "yes".

## .enforcement

- artifacts written on a correction before a confirm = **blocker**
- a batch of files offered as the restatement = **blocker**

## .see also

- `rule.require.escalations-carry-the-analysis`
- demo: `rule.require.distillate-in-prose-before-artifacts-on-a-correction.demo=files-before-the-model.md`

---

written by human + beaver 🦫
