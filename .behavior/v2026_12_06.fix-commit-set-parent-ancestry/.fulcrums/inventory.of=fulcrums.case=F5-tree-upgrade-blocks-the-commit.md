# fulcrum F5: the tree's uncommitted dependency upgrade blocks the commit

## .the fork

the worktree carries an uncommitted dependency upgrade that is not this route's work: declapract-typescript-ehmpathy 0.50.0 → 0.51.3, rhachet 1.54.1 → 1.55.1, role packages bumped, two `patches/*.patch` dropped, `pnpm-*`, and the `.husky/*` hooks it regenerated. the regenerated pre-commit hook refuses any commit while `.husky/check.timestamps.sh` on disk differs from the index (`✋ ConstraintError: … is not staged as it is on disk`). so the fix cannot commit while the upgrade sits unstaged.

- A: commit the upgrade into this pr as its own `chore(deps)` commit, ahead of the fix commit
- B: set the upgrade aside (back up, restore `.husky` and deps to HEAD, commit the fix, put the upgrade back)
- C: the upgrade's owner lands it first; this pr rebases on top

## .taken

none yet; asked of the director. lean: A, since the hooks that refuse are the upgrade's own, the commit stays separable (drop it to revert), and B touches work this route did not author.

## .rework

- A: clean. one commit to drop from the pr
- B: dirty. a missed file corrupts another party's in-flight upgrade
- C: clean, but blocks on another owner

## .confidence

60%. the pr scope and the upgrade's ownership are the director's to decide.

## .where

`git.commit.set --mode apply` on `beav/fix-commit-set-parent-ancestry`, 2026-12-13.

## .verdict

settled by the director, 2026-12-13: A. the upgrade rides in this pr as its own `chore(deps)` commit, ahead of the fix.
