# F4 — the peer reviewers read tree changes this pr does not ship

## the fork

the worktree carries changes that predate this route and are not part of it: `.husky/*` (five hooks plus `commit-msg`, `pre-commit`), `package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml`, two `patches/*.patch` deletions, and `.agent/.actors/…/.claude/*`. the 5.1 guard scopes its lanes by `diffs: since-main` over the worktree, so it reads them. four concerns of the first round target `.husky/*` (r2 blocker.1, r2 nitpick.2, r3 blocker.1, r3 nitpick.1).

- **A, dispute those concerns as out of scope; exclude the unrelated files from the commit**: the pr ships only the fix, its tests and snapshots, the invariants brief, and the route. a defect in a file the pr does not carry cannot ship through it
- **B, fix the `.husky` hooks here**: rejected. those edits are not this route's; they belong to whoever authored them (a practs upgrade, by their shape). to fix them in this pr smuggles unrelated work into a p0 hotfix (`rule.forbid.scope-leaks`)
- **C, edit the guard to exclude `.husky/**`**: deferred. it needs the human's `route.mutate` grant, and it would hide real files from review on a route that may later ship them. the dispute records the reason without a guard change

## taken: A

## rework: clean

no code depends on the choice. if the commander wants the `.husky` changes in this pr, they join a later commit and their concerns get fixed then.

## confidence: 90%, why not higher

the `.husky` changes look like an unfinished practs upgrade, but their author was not confirmed. if they were meant for this branch, the disputed concerns become real work.

## where

`.reviews/peer/5.1.execution.from_vision._.review.i001.*.r002.*` and `*.r003.*`.

## verdict

open, for the commander: the pr body lists the excluded files.
