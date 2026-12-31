# F9 — a pr with an empty rollup still reads passed

- **the fork**: a pr whose `statusCheckRollup` is `[]` reads `check=passed`, as it does today; or a new `none` verdict that never reads green (r11 blocker.3, i005)
- **taken**: keep `passed` for an empty rollup
  - an empty rollup is gh's answer for a repo or branch with no checks configured; a `none` verdict would block every such pr from automerge and every such watch from `done`, a flow change for repos this wish never names
  - the wish removes a red pr read as green; an empty rollup has no red check to misread
  - the half of r11 blocker.3 that is this wish's harm class is repaired: a commit status (`StatusContext`) now reads its own status field, so a red one reads red and an awaited one reads inflight (clamp `stderr-hint` cases 23-25)
  - a null rollup, or one with an element that is no object, refuses at the gate (cases 19, 28); the empty rollup's behavior is pinned (case29)
  - the window after a push, before gh registers a check, is #1948's, with #1149; its shape: `.dream/v2026_12_01.fix.git-release-watch-grace-for-empty-rollup.md`
- **rework**: clean — one `none` arm in `parse_check_counts` and its renders, plus a clamp per path
- **confidence**: 70%. the residual: a pr seconds after push, before gh registers its first check, also shows an empty rollup; whether the watch should wait out that window is a commander call
- **where**: `git.release.operations.sh` `parse_check_counts`; `git.release._.get_one_transport_status.sh`
- **verdict**: owned by #1948, with #1149. a pr just pushed, with no check registered yet, reads as passed; #1948 decides how the watch reads it, so this pr keeps `passed` for an empty rollup
