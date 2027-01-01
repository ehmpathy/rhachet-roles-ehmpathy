---
rework: clean
revoke: two-way
disputes: enroll-verif-test-intent/i003/blocker.1
confidence: 80%
verdict: null
---
# F027 — the judge brain of two cases moved with the harness, and their verdicts stayed

- fork: the review says the judge of `enum-constant.yml` and `magic-string.yml` went from `fireworks/deepseek/v4-pro` to `openrouter/deepseek/flash`, so a weaker judge may pass a review that the old one failed
- taken: dispute. the old brain is absent from the harness that this tree pins (F005, F013), so those two cases could not run at all on it. the change is the minimum for the eval to run. the live eval ran all six cases of the rubric on the new judge, and both old cases passed: 6/6, sensitivity 100%, specificity 100%, so each old check kept its verdict. the checks and their expected values are unchanged
- reachable: yes, in the abstract. a weaker judge can pass what a stronger one fails
- rational: no. the judge is asked whether a named concern is present or absent in a review, and the run shows it answered all of the old ones as before
- relevant: no. the promise of this pull is the two rules and their proof, and the proof needs a judge that runs
- baseless: no. the table of the live run is pasted in `review/self/for.5.3.verification._.has-critical-paths-frictionless.md`
- reckless: no. a wrong dispute leaves a judge that a maintainer can swap back with one line of a case file
- orphaned: no. none, F013 and CL002 name the rest of the harness move
- rework: clean
- revoke: two-way
- where: `src/domain.roles/.evals/cases/arch-hazards-maintenance/enum-constant.yml`, `src/domain.roles/.evals/cases/arch-hazards-maintenance/magic-string.yml`
