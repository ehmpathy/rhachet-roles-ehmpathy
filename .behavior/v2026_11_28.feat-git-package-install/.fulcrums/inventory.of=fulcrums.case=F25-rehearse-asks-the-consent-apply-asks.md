# F25 — whether a rehearse asks consent for a predicted purge

- **fork**: a rehearse refuses a predicted purge without `--purge allow`, as an apply does · or it runs with no consent, since the purge lands in the copy
- **taken**: it refuses, as the vision's case 6 says. a rehearse proves the command a human will apply; the `to apply` line it prints is that same command. a rehearse that ran with no consent would print an apply line that must gain `--purge allow` the human never typed, or one that refuses on the real tree. with consent asked up front, the rehearse and the apply carry the one decision, made once, by the human
- **rework**: clean. `guard_purge` would skip on `MODE == rehearse`, and the apply line would add the flag
- **confidence**: 70%. a caller who rehearses to learn whether a purge is owed meets a refusal that tells them, which is the answer, but in the shape of a stop
- **where**: `git.package.install.sh` · `guard_purge`, `main`
