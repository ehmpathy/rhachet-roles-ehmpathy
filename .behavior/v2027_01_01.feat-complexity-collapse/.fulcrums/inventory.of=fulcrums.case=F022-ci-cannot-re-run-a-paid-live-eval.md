---
rework: clean
revoke: two-way
disputes: enroll-impl-behavior-intent/i004/nitpick.14
confidence: 75%
verdict: null
---
# F022 — a paid live eval is no job for the test suite

- fork: the review says the only proof of the wish's two checks is one live eval that ran by hand, and no test in CI re-proves it or guards a stale rule glob
- taken: dispute. a live eval calls a paid brain, so the suite keeps it skipped on purpose; the four case files are the durable record of the checks, and the run is cited in the yield with its tally. the silent drop of a stale rule glob is bhrain's to refuse, as F008 and F011 say
- reachable: yes. a later edit of a rule can change the eval result with no test red
- rational: no. a maintainer who edits a rule runs `rhx review.eval run` for the rubric, and the tally shows the change
- relevant: no. the wish asks that the two checks pass once, with a record, and the record exists
- baseless: no. the skipped suite and the cited run are on disk
- reckless: no. a wrong dispute leaves a proof that a maintainer can re-run by hand
- orphaned: no. none, F008 and F011 name the reviewer's own refusal
- rework: clean
- revoke: two-way
- where: `src/domain.roles/.evals/eval/runReviewEval.integration.test.ts`, `5.1.execution.from_vision.yield.md`
