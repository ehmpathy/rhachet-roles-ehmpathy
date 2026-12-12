# F13 — gates clear once, before hop one, and the arm is not yet gated structurally

## .the fork
- (a) re-clear the gates at the hop-two arm (`--into prod` from a feature branch waits minutes between hops), and put the clearance in the arm leaf so a future arm site cannot ship past a refusal
- (b) clear once, up front, as the vision's S1 shows; the order is stamp check, gates, preflights, arm

## .taken: (b), with a dream caught for (a)
- the approved vision fixes one up-front run; a second run at hop two changes the contract a gate author reads (`--into` would differ per hop) and is a decision for the commander
- the up-front run fails fast and costs no stamp use; the stale-window hazard is real and named
- the arm-leaf clearance would enforce the order structurally; today the order is line order in one block, proved by p9 (a refusal calls no gh and spends no stamp)

## .rework: dirty
- a hop-two re-clear changes what a gate is called with, and every gate written against the vision's contract would meet a second call

## .confidence: 70%, why low
- the commander may rule the stale window a defect to close in this pr

## .where
- `git.release.sh`, the apply branch; `git.release.operations.sh`, `arm_release_merge`
- `.dream/v2026_12_09.feat.release-gates-clear-at-each-arm.md`

## .verdict
- open: for the commander, at review
