# F17 — the design docs name the first consumer

## .the fork
- (a) strip every consumer name (the dispatcher role, its radio skills, the consumer repo and its issue) from the vision and the execution yield
- (b) keep them in the design docs under `.behavior/`, and keep every shipped file generic

## .taken: (b)
- `rule.forbid.broken-role-composition-order` bars a brief, skill, init, or test in this repo from a name of a consumer's role, skill, file, or term. the shipped files obey it: `howto.register-a-release-gate.md`, `git.release._.run_release_gates.sh`, and the p9 tests carry no consumer name
- the wish itself names the first consumer and its issue as a bound ("the seam's contract must let it register"), and the vision samples show how that registration looks. the design docs under `.behavior/` are the proof of thought the commander asked for, and they never ship in the package
- the lane that raised it offered the same view: a doc-only leak that drops to a nitpick if the rule's scope excludes design docs

## .rework: clean
- a find and replace over two yields, if the commander rules for (a)

## .confidence: 70%, why low
- the rule's scope names briefs, skills, inits, and tests; whether `.behavior/` is in scope is the commander's call

## .where
- `.behavior/v2026_12_09.feat-release-gates-registrable/1.vision.yield.md`
- `.behavior/v2026_12_09.feat-release-gates-registrable/5.1.execution.from_vision.yield.md`

## .verdict
- open: for the commander, at review
