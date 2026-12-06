# F11 — the bhrain 0.42.4 patch clamps retire with the patch

## .the fork

the upgrade that rides along with this fix (seed S1) moves `rhachet-roles-bhrain` 0.42.4 → 0.45.0 and deletes `patches/rhachet-roles-bhrain@0.42.4.patch`. two suites in `src/infra/patches/` clamped that patch, and 4 of their 8 tests red against 0.45.0:

- `rhachet-roles-bhrain.patch.integration.test.ts` (3 tests + snapshot) — the patch made `--as promised` point at `--as passed`, since 0.42.4 rendered the next review's guide but minted no ask for it
- `rhachet-roles-bhrain.review-scope.integration.test.ts` `[case2]` — the patch exempted a single `1.vision.*.md` glob whose matches all lay inside the route

options:

- **re-apply the patch on 0.45.0** — keep both contracts by a new patch
- **retire the clamps of contracts upstream replaced** — keep only what 0.45.0 still guarantees

## .taken, why

retire. each red asserts a contract the upgrade replaced, so the test retires with it (`rule.forbid.test-edit-without-named-proof`, glue replaced):

- promised emit: 0.45.0 mints the next ask on `--as promised` itself. this route's own ladder shows it — review.self 3/8 was promised, and 4/8 was then promised with no `--as passed` between. the defect the patch routed around is gone at the source
- scope exemption: 0.45.0's `getAllTargetsAskedForByName` keeps the strict rule on purpose (a glob is exempt only when it named paperwork and naught else), and fixes the symptom at the template: bhuild 0.26.0's stage guards bind two globs (`$route/1.vision.*.md` + `$route/1.vision.experience.*.md`, as this route's `1.vision.guard` shows). that bind is `[case1]`, which stays and passes; `[case3]` (the catch-all does not loosen) stays and passes

a re-applied patch would fork bhrain's deliberate rule in this repo — a patch whose cause upstream already answered.

## .rework

clean — `rhx cpsafe` restores both from the rmsafe trash; a new patch would be one `git.package.patch` run.

## .confidence — 85%, why not higher

the scope suite's single-glob case may matter to a route made from an older template, with a one-glob guard. such a route would see a narrowed vision lane, not a failure; its fix is the guard edit `[case1]` names.

## .where

- `src/infra/patches/rhachet-roles-bhrain.patch.integration.test.ts` and its snapshot — removed
- `src/infra/patches/rhachet-roles-bhrain.review-scope.integration.test.ts` — `[case2]` removed; `[case1]` now carries the why of the two-glob bind
