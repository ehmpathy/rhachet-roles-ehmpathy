## the solution

the declapract.upgrade route now refuses passage while any `@declapract:review` marker stands in source. a marker is fixed in code, or removed as a false positive with a one-line why and a reseed issue on `ehmpathy/declapract-typescript-ehmpathy`.

- `rhx declapract.upgrade markers` scans tracked and untracked source, hidden dirs included (`.husky/`, `.github/`, `src/.test/`), minus `.route/`, `.behavior/`, `.agent/`, `node_modules/` and `*.md`. exit 0 = none stand, exit 2 = some stand, exit 1 = git absent or `git grep` faulted (never read as a pass)
- new stone `3.0.repair.review.markers` owes the resolution of each marker, with a guard whose judge runs `markers`; stone `3.4` carries the same judge as a backstop
- `init` refreshes an in-flight upgrade route in place, so a route of an older template picks up the new stone and guard
- the guard is a mechanism: the judge reads the scan, so a driver cannot skip it with a prompt

## why it works

the scan is a `git grep` over the tree, so a marker in a hidden dir counts and a mention in a route yield, a brief or a doc does not. the judge passes only when the count is 0.

## the clamp

- case10: red with a marker left, green once it is fixed
- case11: every emit shape is detected (yaml `#`, jsdoc `*`, `/*`, `/**`, json key)
- case12: mentions never count (route yields, `.agent/`, strings, gitignored files, markdown)
- case28: markers under `.husky/`, `src/.test/` and `.github/` count and one under `node_modules/` does not; proved red with the `node_modules` exclude reverted (4 markers counted, exit 2), green with it restored
- the guard suite drives the real bhrain engine through the reopened drive, the refusal, the passage and the backstop
- 39 integration tests pass; types and lint pass

## to know before merge

- `blackbox/declapract.upgrade.markers.acceptance.test.ts` has not run: the two keyrack keys its jest setup requires (`OPENROUTER_API_KEY`, `EHMPATHY_SEATURTLE_GITHUB_TOKEN`) are absent where it was built. it asserts without a snapshot; CI should run it, and snapshots are owed after the first keyed run
- the declapract-upgraded `.husky/` hooks are not in this pr: the marker fix is its one goal, and the hook drift is a separate pr (see `.dream/v2026_12_02.reseed.declapract-husky-hook-fixes.md`)
- the real `route.bind.set` write is a mock exception (a real write mutates the branch bind)
- the route's fulcrums and four caught dreams live under `.behavior/v2026_12_02.fix-route-unresolved-review-markers/` and `.dream/`

## pushback footnote

- the upgrade route leaves `@declapract:review` markers to the stone-2 hazard scan, with no stone or guard that owns them — `declapract.upgrade/templates/2.detect.hazards.{stone,guard}` — overturned by svc-ads-online-search's route, which passed with 89 marker lines its own stone-2 yield counted, and by the commander's review comment on app-marketplace-web#439
