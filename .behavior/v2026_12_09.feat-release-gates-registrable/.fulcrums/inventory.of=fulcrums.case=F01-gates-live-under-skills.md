# F01 — gates live under the role's `skills/`

## .the fork
- (a) discover at `.agent/repo=*/role=*/gates/git.release/*.sh`, the path #1763 names
- (b) discover at `.agent/repo=*/role=*/skills/gates/git.release/*.sh`

## .taken: (b)
- rhachet 1.55.2 links a role's `briefs`, `skills`, `inits` and its files, and no other dir
  - `node_modules/rhachet/dist/domain.operations/invoke/link/execRoleLink.js:121-141`
- so under (a), a gate a published role ships never reaches a consumer's `.agent/`; the seam would discover zero gates in every real tree, and every test would pass on a fixture no consumer can produce
- `skills/` links whole (single-dir mode), so any subdir of it ships today
- side effect: `rhx list` walks every file under `skills/` (`rhx list guard_release` finds `git.release._.guard_release_meter`), so a gate is also runnable by hand as `rhx <slug>` — read only, so harmless, and useful to check one gate alone

## .rework: clean
- one glob constant in the discovery operation, plus the consumer's file path (bhuild#810, unmerged)
- the root fix is upstream: rhachet links `gates/` as a fourth resource kind. caught as a dream

## .confidence: 70%, why low
- it departs from the literal contract in #1763, which the parallel crew on bhuild#810 also quotes
- the consumer must place its gate at the same path, or the two prs disagree in silence

## .where
- `.behavior/v2026_12_09.feat-release-gates-registrable/1.vision.yield.md` § the contract

## .verdict
- open: for the commander, at review
