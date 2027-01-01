---
rework: clean
revoke: two-way
disputes: mech-test-intent/i001/blocker.1
confidence: 90%
verdict: null
---
# F026 — the case count of the skipped eval test follows the case files

- fork: the review says the change of the expected case count from 2 to 6 in `runReviewEval.integration.test.ts` is a change of an expected value with no proof
- taken: dispute. the test asserts that the harness loads every case file of the rubric `arch-hazards-maintenance`. this pull added four case files to that rubric, so the fact moved from 2 to 6 and the count followed it. no case was cut, and no expected value was bent toward a wrong output
- proof: `rhx globsafe --pattern 'src/domain.roles/.evals/cases/arch-hazards-maintenance/*'` lists six files: `add-without-rung-line`, `add-with-rung-line`, `dense-review-round`, `enum-constant`, `magic-string`, `part-serves-no-promise`. the `rhx review.eval rubrics` table shows 6. the argument is also written in `review/self/for.5.3.verification._.has-preserved-test-intentions.md`
- reachable: yes, in the abstract. a count can be bent to fit a broken output
- rational: no. here the count equals the number of files on disk
- relevant: no. the intent of the test, that the harness loads each case, is the same and now exact
- baseless: no. the list of six files is checked
- reckless: no. a wrong dispute leaves a count that a run of the suite would show red
- orphaned: no. none, no change is left over
- rework: clean
- revoke: two-way
- where: `src/domain.roles/.evals/eval/runReviewEval.integration.test.ts`, `src/domain.roles/.evals/cases/arch-hazards-maintenance/`
