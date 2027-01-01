---
rework: clean
revoke: two-way
disputes: enroll-impl-arch-defects/i005/blocker.1
confidence: 80%
verdict: null
---
# F024 — the scratch dir cannot be ignored, or the review reads zero files

- fork: the review says the scratch dir is untracked and not ignored, so a crashed run leaves a fixture that a `git add .` can stage
- taken: dispute. the review skill finds its targets with a glob that respects `.gitignore`, and an ignored dir gives "zero files" (the first eval run failed on that). the cure is to keep the dir unignored. each run removes its own run dir in a `finally`, and the staged-index guard refuses a run when a leftover is staged. a crash that no `finally` can meet leaves one untracked dir that `git status` shows
- reachable: yes. a killed run leaves `run-*/code.ts`
- rational: no. an eval run is a deliberate maintainer act, and a kill in the middle is rare
- relevant: no. the promise of the eval is its tally, and a leftover file never changes it
- baseless: no. the zero-file failure was seen in this pull and is in the yield
- reckless: no. a wrong dispute leaves one untracked dir that the next run ignores and a maintainer deletes
- orphaned: no. none, CL003 moves the harness, and its new home can pick a temp dir outside the repo
- rework: clean
- revoke: two-way
- where: `src/domain.roles/.evals/rubric/runRubricReview.ts`
