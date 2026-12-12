# F06 — the 10s bound via git.repo.test's `run_bounded`

## .the fork
- (a) call the `timeout` binary directly
- (b) source `run_bounded` from `git.repo.test/git.repo.test.operations.sh`
- (c) lift `run_bounded` to a shared home first, then use it from both skills

## .taken: (b)
- (a) assumes gnu coreutils: stock macOS has no `timeout`, and busybox's rejects `--kill-after`; humans run git.release on macOS. no skill in this repo calls bare `timeout`
- `run_bounded` already falls back timeout → gtimeout → bash watchdog, kills the whole process group (so a hung grandchild dies with the gate), and tells a fired bound apart from a failed command
- a skill that sources a peer skill's operations has precedent: `git.release/output.sh:21` sources `../git.commit/output.sh`
- (c) moves a file another skill owns and renames its `GIT_REPO_TEST_*` knobs: real work with ripple, past this pr's due time. caught as a dream

## .rework: clean
- one `source` line; the lift later repoints it

## .confidence: 75%, why low
- `rule.forbid.misplaced-operations` (architect) grades an import from a peer's leaf as a blocker; the extant git.commit precedent argues the mechanic skills treat peer skills as one family, but a reviewer may still grade it

## .where
- the gate run operation in `git.release/`

## .verdict
- open: for the commander, at review
