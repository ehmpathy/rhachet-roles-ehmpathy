# F03 — apply order: stamp check → gates → pr preflights → arm

## .the fork
- (a) gates first, before the stamp check
- (b) stamp check, then gates, then the no-pr and unpushed preflights, then the arm that spends
- (c) gates last, just before the arm

## .taken: (b)
- `git.release.sh:592-597` puts the stamp check first on purpose: a stampless crew meets the stamp refusal before any other. (a) would undo that
- the spend lives in the arm (`git.release.operations.sh:418`), so under (b) or (c) a gate refusal spends naught; #1763's "stamp spent only after every gate passes" stays true either way
- (b) over (c): a gate refusal is a fact about the tree (undelivered radio tasks), apart from pr status; to show it before a pr refusal saves one round trip when both apply

## .rework: clean
- one block moved within `git.release.sh`

## .confidence: 85%, why low
- (c) is defensible: a pr refusal is the cheaper fix, so some would show it first

## .where
- `git.release.sh`, after the `--mode check` call

## .verdict
- open: for the commander, at review
