# F3 — the `.husky` edits in the worktree are not this route's, and stay out of its pr

- **the fork**: answer the peer concerns on `.husky/check.lockfile.sh`, `check.secrets.sh`, `check.timestamps.sh`, `check.timestamps.lock.sh`, `check.yalc.sh` with fixes in this route, or dispute them as outside it
- **taken**: dispute. those files carried edits before this route began (see the `git status` the session opened with: `M .husky/*` beside `package.json`, `pnpm-lock.yaml`, `patches/*`). no stone of this route touched them, and the wish names gh reads in `git.release` and `git.commit.push` alone. the review guard's `since-main` scope reads the worktree, so it graded them as if they were this route's diff. the pr commit stages the route's files only, so none of the `.husky` edits ship with it
- **rework**: clean — if the commander wants them reviewed here, it is a second review lane on the same files; no code of this route depends on them
- **confidence**: 90%. the residual 10% is ownership: the edits belong to whoever made them (a prior session or the human), and that owner may want the peer concerns forwarded
- **where**: `.husky/*`; concerns r2 nitpick.1–2, r3 nitpick.2, r9 blocker.1, r9 nitpick.1–2; 5.3 i003 repo-rules blocker.1, nitpick.1–3 and acceptance-journey nitpick.1
- **the remedy at the cause**: a guard edit, `--paths-wout '.husky/**'` on the review lanes, so they stop to grade files this pr leaves as main has them. it waits on `rhx route.mutate grant allow` (a human's act)
- **a practical note for the commit**: husky runs the worktree's hooks, so the edited `check.timestamps.sh` (which drops the `.ts`/`.sh` exemption) would scan `mockGh.ts`, whose fixtures carry clock stamps. the commit for this pr must run with the hooks as they are on `main`, or the out-of-route edits set aside first
- **verdict**: open
