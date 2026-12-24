# F17 · the lifted skills are proven at both grains: an integration suite per skill, one acceptance suite through rhachet

## .the fork

the 5.3 peer lanes `ergo-acceptance-journey-coverage` and `enroll-verif-snapshot-coverage` read `rule.require.test-coverage-by-grain` as owed an acceptance suite for the new cli skills. each skill already has a `.integration.test.ts` that spawns the real `.sh` (or the built `dist/` copy, for the lint) as a subprocess, with snaps on the happy path and every refusal.

- (a) keep the integration suites as the only contract proof
- (b) add one acceptance suite that drives each lifted skill through `npx rhachet run` in a repo linked to both roles

## .taken: (b)

- the repo's convention has both grains: `blackbox/*.acceptance.test.ts` drives skills through rhachet (`grepsafe`, `git.release.uses`, `git.branch.uses`, `permissions.get`, and more), beside each skill's own integration suite. (a) rested on a false premise, that no skill here has an acceptance suite; a glob of `**/*.acceptance.test.ts` disproved it
- the integration suites prove each skill's branches; the acceptance suite proves the road a crew walks: the rhachet dispatch, the built `dist/` copy, the lint's `.js` beside its `.sh`, and the real `npx rhachet run --skill sedreplace` sub-call under `sedreplace.batch` (no shim, F19)
- `blackbox/lifted.mods.acceptance.test.ts`: `--help` through rhachet for all seven lifted skills; a real journey each for `sedreplace.batch`, `mvsafe.batch`, `lines.slice`, `names.list`, and the lint (defect → exit 2, fix → exit 0)

## .rework: clean

new test file only; no prod code changes.

## .confidence: 90%

## .where

`blackbox/lifted.mods.acceptance.test.ts`; the eight skill integration suites; `5.3.verification.yield.md` § tests executed

## .verdict

reversed at the 5.3 peer review: (a) was disputed at i001, then overturned on evidence at i003 (`enroll-verif-snapshot-coverage` blocker.1); (b) landed.
