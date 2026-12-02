# F29 — the verb keeps each install log, unswept

- **fork**: sweep old `.log/…/skill=git.package.install/<stamp>.log` files on each call · or keep every log and leave a sweep policy to the repo's `.log/` practice
- **taken**: keep. a log is the record a fault points at (`log:` leaf in every fault render); a sweep at the next call could delete the log a human was sent to read. `.log/` is git-ignored, one install writes one small file, and no peer skill sweeps its logs either
- **rework**: clean. one `find -mtime` sweep in `gen_install_claim`, behind the claim
- **confidence**: 80%. a tree that installs many times a day for months grows a dir of small files
- **where**: `git.package.install.sh` · the pnpm run's log path under `.log/role=mechanic/skill=git.package.install/`
