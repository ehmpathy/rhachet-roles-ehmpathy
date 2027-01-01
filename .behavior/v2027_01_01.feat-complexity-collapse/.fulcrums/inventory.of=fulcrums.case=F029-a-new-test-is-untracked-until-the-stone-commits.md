---
rework: clean
revoke: two-way
disputes: enroll-verif-snapshot-blemishes/i005/nitpick.2
confidence: 95%
verdict: null
---
# F029 — a new test is untracked until the stone asks for the commit

- fork: the review says `runRubricReview.integration.test.ts` is absent from the tree, since `git ls-files` finds only `runRubricReview.ts`
- taken: dispute. the file exists at `src/domain.roles/.evals/rubric/runRubricReview.integration.test.ts` and is new and untracked. this route commits only when a stone asks (`rule.forbid.commits-the-route-did-not-ask-for`), so every new file of this pull is untracked until then. the test ran and passed in the suite of this round (42 passed), and its snapshot sits beside it
- reachable: no. a reader of `git ls-files` sees an untracked file as absent, and a read of the disk sees it
- rational: no. the commit of the stone stages it
- relevant: no. the claim of the i003 answer is true of the disk
- baseless: no. a glob of the path lists the file
- reckless: no. a wrong dispute costs one read
- orphaned: no. none, the commit at the stone that asks for it carries the file
- rework: clean
- revoke: two-way
- where: `src/domain.roles/.evals/rubric/runRubricReview.integration.test.ts`
