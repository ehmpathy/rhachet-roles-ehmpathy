# F19 — the ambient worktree edits a peer review graded

- **fork**: fix the `.husky/*` hooks, `package.json`, and `.agent/repo=.this/role=any/boot.yml` the peer lanes graded · or leave them, out of this route's scope, and never stage them
- **taken**: leave them. this route wrote none of them. `git status` shows each as an uncommitted edit (`M .husky/check.timestamps.sh`, `?? .husky/check.secrets.sh`, `M package.json`) from a practice bump in the worktree, not a file this route's verb or tests touch. `package.json` and the practices belong to #1388, which the wish bars this route from. the lanes saw them because local `main` lags `origin/main` and the review scope is `since-main` over the uncommitted tree
- **rework**: clean. the commit stages this route's paths by name, so none of these files ride the pr; a fix belongs to #1388 or to the declapract practice upstream
- **confidence**: 95%. the residual 5%: an edit made by a prior session of this same route; `git log` shows no route commit on these paths
- **where**: `.husky/check.timestamps.sh` · `.husky/check.secrets.sh` · `.husky/check.timestamps.lock.sh` · `package.json` · `.agent/repo=.this/role=any/boot.yml`
- **lever owed**: a guard edit `--paths-wout '.husky/**'` would drop them from the lanes; it needs the human's `rhx route.mutate grant allow`
