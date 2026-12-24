# F15: how the deviation records stay true

## .the fork
verify proves the verbatim set by sha256 and skips each deviated file via `--wout`. the deviations sit on record as unified diffs in `appendix/5.1.deviations.*.diff.md`, made by `--mode diff` against the peer clone. a later edit to a deviated file leaves that diff stale, and no hermetic test can rerun `--mode diff`, since it needs the peer clone.
- (a) each deviated file is this repo's own code from the moment it deviates: its jest suite and snapshots pin its behavior, and the verification stone regenerates both diffs and compares them to the recorded ones
- (b) record an expected post-lift sha256 per deviated file, and a hermetic test that hashes each and compares
- (c) vendor each deviated file's source bytes into the repo, so a hermetic test can rebuild the diff

## .taken
(a). (b) catches an edit but not its sense: every intended fix would also turn it red, so it re-pins on each change and proves only that someone re-pinned. (c) ships a second copy of upstream code, which the wish's lossless frame forbids by spirit. the claim the diff backs is a review claim: what this pr changed against the pin. the suites carry the behavior claim. the verification stone owns the drift check: it reruns `--mode diff` for both roles and confirms the recorded diffs match, so a stale record cannot pass the route.

## .rework
clean: a later hash manifest and one test, with no change to any skill.

## .confidence
80%. a reviewer may still prefer a hermetic check over a route-stone check.

## .where
`appendix/5.1.deviations.architect.diff.md` · `appendix/5.1.deviations.mechanic.diff.md` · stone `5.3.verification`

## .verdict
open
