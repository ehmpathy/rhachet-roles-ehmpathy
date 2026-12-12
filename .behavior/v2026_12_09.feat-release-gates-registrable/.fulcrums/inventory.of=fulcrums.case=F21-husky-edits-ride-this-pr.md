# fulcrum F21: the hook edits from the deps upgrade ride this pr

## .the fork
- a: set the `.husky` edits aside for one commit, then restore them (the stash was denied)
- b: stage the `.husky` edits so the on-disk pre-commit hook lets the commit through
- c: commit the whole deps upgrade first, as its own commit

## .taken
b. the on-disk `check.timestamps.sh` refuses any commit while `.husky` differs from the index, and a. was denied. c. would pull `package.json`, the lockfile, and `patches/*` into this pr, a wider spread than b.

## .rework
clean: revert the seven `.husky` paths in the pr; no seam file depends on them.

## .confidence
60%. the hook files are out of scope for #1763, and the commander may prefer c.

## .where
`.husky/check.lockfile.sh`, `check.secrets.sh`, `check.timestamps.lock.sh`, `check.timestamps.sh`, `check.yalc.sh`, `commit-msg`, `pre-commit`

## .verdict
open, for the commander.
