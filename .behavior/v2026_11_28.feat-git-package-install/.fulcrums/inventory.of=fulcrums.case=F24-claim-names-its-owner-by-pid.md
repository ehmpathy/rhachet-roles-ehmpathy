# F24 — how a claim names its owner

- **fork**: the bare pid, checked by `kill -0` · or the pid plus its start time from `/proc/<pid>/stat`
- **taken**: the bare pid. a claim lives under one tree's `.temp`, which one user's clones write; a pid that belongs to another user (where `kill -0` reads as dead) does not arise there. a recycled pid reads a dead claim as live; the refusal names the owner pid and the `rhx rmsafe` command to clear it, so the cost is one named step, never a silent wrong install. `/proc` is linux alone, and the verb's other reads stay portable where peers make them so
- **rework**: clean. `is_claim_live` and the pid write in `gen_install_claim` are the only two sites
- **confidence**: 80%. a long-lived host that recycles pids fast could show a stale claim as live once
- **where**: `git.package.install.sh` · `is_claim_live`, `gen_install_claim`
