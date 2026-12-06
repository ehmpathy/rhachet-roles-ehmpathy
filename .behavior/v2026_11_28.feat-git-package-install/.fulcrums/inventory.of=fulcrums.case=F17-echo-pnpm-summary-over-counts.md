# F17 — what an apply reports about node_modules

- **fork**: parse pnpm's output into the gallery's `node_modules: N added, M removed, K unchanged` (o2, o4, o9, o11) · or echo pnpm's own last line (`pnpm: Done in 1.2s`, `pnpm: Already up to date`) beside the log path
- **taken**: echo pnpm's last non-blank line. pnpm prints its counts in more than one form (`Packages: +3 -1`, a progress line, `Already up to date`), and the forms move across majors. a parse would guess at a format the verb does not own; a wrong count would lie to the clone. the full output stays in the log the render names
- **rework**: clean. one transformer that reads the log, one render line in `do_apply`, snapshots re-recorded
- **confidence**: 80%. the gallery labeled its counts illustrative; the shape of the line was still a promise the render does not keep
- **where**: `git.package.install.sh` · `do_apply`; snapshots [case2], [case4], [case8]
