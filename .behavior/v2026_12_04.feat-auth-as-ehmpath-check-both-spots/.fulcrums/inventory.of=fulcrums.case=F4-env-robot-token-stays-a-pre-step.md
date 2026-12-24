# F4 — the pull family's env robot token

- **fact**: `set_comment_auth` (`git.pull.comment.operations.sh:439-473`) reads `EHMPATHY_SEATURTLE_GITHUB_TOKEN` from the env before keyrack, for ci and `git.repo.test`
- **fork**: (a) keep it ahead of keyrack under `as-ehmpath` · (b) treat it as the ambient spot · (c) drop it
- **taken**: (a). the var names the robot token explicitly, so it needs no email check; it is neither keyrack nor the gh login. `as-ehmpath-via-keyrack` and `as-ehmpath-via-ambient` skip it, so each explicit value reads exactly the spot it names
- **rework**: clean
- **confidence**: 75%
- **where**: `skills/git.pull.comment/git.pull.comment.operations.sh`
