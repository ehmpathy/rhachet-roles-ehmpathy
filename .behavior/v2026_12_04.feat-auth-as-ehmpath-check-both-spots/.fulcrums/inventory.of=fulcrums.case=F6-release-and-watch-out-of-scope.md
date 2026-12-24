# F6 — skills with no --auth

- **fact**: `git.release` calls `fetch_github_token` with no `--auth` flag; `git.pull.watch` reads its own keyrack slugs (`git.pull.watch.token.sh`)
- **taken**: out of scope. the wish names "every skill of this role that takes `--auth`"; these two take none. `fetch_github_token` keeps its name and keyrack-only behavior, so `git.release` is unchanged
- **rework**: clean
- **confidence**: 85%
