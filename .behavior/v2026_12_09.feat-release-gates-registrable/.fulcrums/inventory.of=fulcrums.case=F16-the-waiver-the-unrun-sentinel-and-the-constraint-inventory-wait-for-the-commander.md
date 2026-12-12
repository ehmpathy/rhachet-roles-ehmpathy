# F16 — the waiver, the unrun sentinel, and the constraint inventory wait for the commander

## .the fork
- (a) add a sponsor-granted gate waiver (a meter at a tty, one use, named in the footer); start `RELEASE_GATE_WORST` at an `unrun` sentinel and have every consumer refuse a value outside `0|1|2`; itemize the seam's invariants and assumptions in an inventory, with ids cited in the test names
- (b) ship the seam fail-closed as the vision has it, with no waiver; keep the `0` initial value, since the one caller runs the gates before it reads the verdict

## .taken: (b), with the call named for the commander
- the waiver is a new meter, a new verb, and a way past a gate: it changes what a gate author can rely on, and the first consumer builds against the vision's contract. the commander decides it before the first consumer lands
- the sentinel is a defensive guard for a caller that does not exist: the one caller calls the runner in the current shell, in the line before it reads the verdict. a sentinel in a bash `[[ -eq ]]` also turns a word into a variable name, which reads as `0`, so a careless version is worse than the plain value
- the constraint inventory is real work across the repo's constraint convention (ids, enforcement kinds, a review-by date); the three invariants are proved by named p9 cases today

## .rework: clean
- each is additive; none changes the contract a gate meets

## .confidence: 65%, why low
- a broken gate blocks every release of a tree that links its role; the commander may rule the waiver a blocker for the first consumer

## .where
- `git.release._.run_release_gates.sh`: `RELEASE_GATE_WORST`; the brief `howto.register-a-release-gate.md`

## .verdict
- open: for the commander, at review
