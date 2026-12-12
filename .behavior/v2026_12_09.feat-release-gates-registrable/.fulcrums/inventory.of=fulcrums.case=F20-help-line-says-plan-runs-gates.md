# F20 — the help line says a bare plan runs gates

## .the fork
- (a) keep the original help line `--mode plan   show status only (default)`, so the no-gate help snapshots stay as they were
- (b) change the line to `--mode plan   show status + run release gates (a bare plan only), read only (default)`, and move the two help snapshots with it

## .taken: (b)
- the wish asks for unchanged behavior with no gate registered, and run output is unchanged: the p1 and p2 snapshots that pin run output did not move
- the help text documents the command, and the command now does one more act in plan mode: it calls each registered gate. the original line would tell a caller plan calls no gate, which is false once a gate exists
- the two help snapshots move by that one line, and no other line

## .rework: clean
- revert one `echo` line and two snapshot lines, if the commander prefers the old help text

## .confidence: 72%, why low
- a reviewer reads the help line as a change to the no-gate surface; the commander may want the old line and a longer note in the gate brief

## .where
- `src/domain.roles/mechanic/skills/git.release/git.release.sh` (the `--mode plan` help line)
- the p1 and p2 snapshots

## .verdict
- open: for the commander, at review
