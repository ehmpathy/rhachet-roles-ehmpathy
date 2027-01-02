# F2 — the `💬` line at 0

## the fork
- A: always show (`💬 all comments answered` at 0)
- B: show only while ≥1 comment waits

## taken: B
progressive disclosure: a pr with naught to answer reads like any release before the gate. the line appears only when it asks the driver to act.

## why silence at 0 is safe
a failed read is a loud malfunction (case=6, case=13), never a silent 0. so no line means the read ran and found naught; it cannot mean the gate never ran.

## rework: clean
one condition in the emitter; snapshots re-run.

## confidence: ruled

## where
`git.release._.emit_comment_gate.sh` · 1.vision.yield.md § the contract · case=3, case=16 · p9 case2

## verdict
ruled by the commander: B. no line at 0.
