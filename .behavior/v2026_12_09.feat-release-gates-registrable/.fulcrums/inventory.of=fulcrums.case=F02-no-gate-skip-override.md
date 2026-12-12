# F02 — no `--gate-skip` override in this pr

## .the fork
- (a) ship `--gate-skip <slug>` for a human at a tty, as the meters gate human acts
- (b) ship no override

## .taken: (b)
- #1763 names (b) as its own best guess: add it only if a gate proves wrong in the field
- a gate that is wrong is fixed in its role; a release that must ship past it today can still be shipped by a human through `gh pr merge`, outside the skill

## .rework: clean
- an added flag; no extant caller changes

## .confidence: 90%, why low
- the first gate (radio-queue-drained) has never run in the field; a false refusal is possible

## .where
- `1.vision.yield.md` § open questions

## .verdict
- open: for the commander, at review
