# F4: lossless copy via a skill

## .the fork
no paved command reads raw bytes from another clone: `git.repo.get lines` renders with line numbers and tree glyphs; a direct read of `~/git/ahbode/...` is blocked as cross-repo access.
- (a) retype each file from the rendered output; lossy by construction for 130 files
- (b) a `.this` skill (`lift.files.from.repo`) that runs `git show <ref>:<path>` in the source clone and writes each target, then verifies each pair by sha256

## .taken
(b). it is the only path that proves lossless, and a lift from a downstream mod recurs, so it pays as pavement. it reads the source clone, never writes it. a drift or an entry absent at the ref exits 2 and names the fix; an absent entry writes no file of that role, so no role lands half-lifted (`case=9`). apply resolves `--ref` to one commit sha and reads every file at it; a read-only verify mode reruns the check against that pinned sha at the verification stone, so a branch that moves on never reads as drift.

## .rework
clean: a new skill in `.agent/repo=.this/role=any/skills/`; no role contract changes.

## .confidence
80%. the skill shells into a peer clone; the cross-repo guard targets ad hoc Bash, not a skill, but a reviewer may want it as a `git.repo.get` subcommand instead.

## .where
`.agent/repo=.this/role=any/skills/`

## .verdict
open
