# tldr

## severity: blocker

a correction changes your picture before it changes any file. when the human corrects a picture, a
term, or a frame, restate the corrected picture in a few lines of prose first, then write artifacts
from that restatement. a plain fix (a typo, a named line) is exempt.

the restatement goes up; it does not halt the drive. unsure of your read → itemize it as a fulcrum
and proceed on the best guess. wait on a confirm only when a wrong read would make the rework dirty.

---
---
---

# deets

## .the two polarities

- **require**: on a correction of a picture, term, or frame, a short prose restatement goes up
  first, and the artifacts are written from it
- **forbid**:
  - artifacts written on a fresh correction with no restatement ahead of them
  - a batch of files offered as the restatement
  - a correction of the picture answered with edits to the files

## .why

- **artifacts written at once carry the next wrong read.** the correction moved the picture; the
  files only show where it moved to, and the first read of that is often off
- **the human then corrects the files, not the picture.** each round cures a symptom, and the
  picture stays wrong
- **a restatement costs one paragraph.** the human can catch a wrong read in it at a glance, where
  a batch of files costs a round of review per wrong read

## .when to wait on a confirm

the restatement is a record, not a gate (`rule.always.defer-fulcrums-to-last`, driver):

| your read of the correction | then |
|---|---|
| confident | restate, write the artifacts |
| under ~93% confident, rework clean | restate, itemize the fulcrum, write the artifacts |
| under ~93% confident, rework dirty (later work would build on it) | restate, itemize the fulcrum, and wait on the confirm last |

## .the test

did the human correct a picture, a term, or a frame? yes → restate it in prose before any artifact;
itemize a fulcrum if unsure. no (a typo, a named line) → fix it.

## .example

surf school. the owner says "packs are summed, not picked". 👎 the desk rewrites four forms at
once. 👍 the desk writes "so: a surfer gets a lesson while his live packs, summed, have one", then
rewrites the forms from that line.

## .enforcement

- artifacts written on a correction with no prose restatement ahead of them = **blocker**
- a batch of files offered as the restatement = **blocker**
- a halt for a confirm where the rework would be clean = **nitpick**

## .see also

- `rule.always.defer-fulcrums-to-last` (driver) — a fork does not halt the drive
- `rule.always.itemize-the-fulcrums-you-best-guess` (driver) — where an unsure read is recorded
- demo: `rule.require.distillate-in-prose-before-artifacts-on-a-correction.demo=files-before-the-model.md`

---

written by human + beaver 🦫
