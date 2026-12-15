# inventory.of=fulcrums

| case | title | rework | status | confidence |
|---|---|---|---|---|
| F01 | gates live under the role's `skills/`, since rhachet links no `gates/` dir | clean | best-guessed | 70% |
| F02 | no `--gate-skip` override in this pr | clean | best-guessed | 90% |
| F03 | apply order: stamp check → gates → pr preflights → arm (spend) | clean | best-guessed | 85% |
| F04 | a refusal nests the gate's whole stdout under its line, unparsed | clean | best-guessed | 85% |
| F05 | plan shows each verdict and never changes plan's exit code | clean | best-guessed | 88% |
| F06 | the 10s bound via git.repo.test's `run_bounded`, sourced from a peer skill | clean | best-guessed | 75% |
| F07 | the `.husky/*` edits in the diff are not this change | clean | best-guessed | 85% |
| F08 | a lane that emits a blocker with template text is no concern | clean | best-guessed | 90% |
| F09 | `BOUND_OUTCOME` is a declared output of `run_bounded` | clean | best-guessed | 82% |
| F10 | no EXIT trap for the gate temp files: the caller owns the EXIT trap | clean | best-guessed | 78% |
| F11 | one-line appends and the trap install stay in the orchestrator | clean | best-guessed | 80% |
| F12 | the gates footer and the stamp footer are proved apart | clean | best-guessed | 75% |
| F13 | gates clear once, before hop one; the arm is not yet gated structurally | dirty | best-guessed | 70% |
| F14 | the full apply journey and the untested hops wait for the commander | clean | best-guessed | 72% |
| F15 | the hint, the output cap, and the word "gate" stay as the vision has them | clean | best-guessed | 68% |
| F16 | the waiver, the unrun sentinel, and the constraint inventory wait for the commander | clean | best-guessed | 65% |
| F17 | the design docs name the first consumer | clean | best-guessed | 70% |
| F18 | the contract version has one value, so there is no negotiation to test | clean | best-guessed | 80% |
| F19 | a footer-only snapshot begins with a blank line | clean | best-guessed | 75% |
| F20 | the help line says a bare plan runs gates | clean | best-guessed | 72% |
| F21 | the hook edits from the deps upgrade ride this pr | clean | best-guessed | 60% |