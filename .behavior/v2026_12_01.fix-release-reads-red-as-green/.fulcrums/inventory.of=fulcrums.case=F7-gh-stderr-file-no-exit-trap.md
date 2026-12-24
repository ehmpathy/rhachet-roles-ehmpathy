# F7 — the gh stderr temp file is removed on each return, with no EXIT trap

- **the fork**: `mktemp` per gh call, then `rm -f` on every return path; or a `trap … EXIT` that removes it on a signal too (r7 nitpick.1, i003)
- **taken**: `rm -f` on each return, no trap, as the vision fixed (`1.vision.yield.md`, cons) and as the paved twin in `git.repo.get` does
  - `_gh_with_retry` is a function, sourced into skills that set their own traps; an `EXIT` trap set inside it replaces the caller's trap, which is a worse hidden side effect than the leak it prevents
  - the leak is one small file under the system temp dir, only on a signal or an abort mid-call; the os clears its temp dir
- **rework**: clean — a trap that appends to the caller's trap, or one temp file per skill run, is local to two files
- **confidence**: 80%
- **where**: `git.release/git.release.operations.sh` (`_gh_with_retry`), `git.commit/git.commit.push.sh` (`PR_GH_ERR_FILE`)
- **verdict**: open
