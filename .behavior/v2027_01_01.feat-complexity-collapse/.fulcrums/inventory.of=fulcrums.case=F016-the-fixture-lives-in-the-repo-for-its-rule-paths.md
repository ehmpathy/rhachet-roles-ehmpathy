---
rework: clean
revoke: two-way
disputes: enroll-impl-arch-defects/i004/blocker.6
confidence: 70%
verdict: null
---
# F016 — the eval fixture lives in the repo

- fork: the review says a hermetic temp git repo would remove the guard, the scratch dir, and the union trick
- taken: dispute. the rubric skill loads its rules from `.agent/repo=ehmpathy/...` paths in the repo, so a temp repo would need those paths linked in; that is a larger part than the guard it removes. the guard is a small named operation, and the scratch dir is one line
- reachable: yes. a run with staged files meets the refusal
- rational: no. a maintainer with a staged index gets a refusal that names the fix
- relevant: yes, as a taste for a smaller part, but the alternative is a bigger one
- baseless: no. the rules paths are in the skill
- reckless: no. a wrong dispute costs a refusal on a staged index
- orphaned: no. none, the guard names its fix
- rework: clean
- revoke: two-way
- where: `src/domain.roles/.evals/rubric/runRubricReview.ts`
