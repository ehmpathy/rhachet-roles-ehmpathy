# F13 — the `3.4` backstop is proven by its two parts, not by a route simulation

- **the fork**: a reviewer asked for a test that the route's end refuses passage when a marker comes back after `3.0`. (a) drive a route through bhrain's guard in a test · (b) prove the two parts this repo owns
- **taken**: (b)
- **why**:
  - the backstop is one line in the `3.4` guard: `$rhx declapract.upgrade markers`. the refusal is bhrain's guard, which runs that line and reads `passed:`
  - this repo owns two facts, and each is clamped: the line is in the `3.4` guard (case1, case14, with a bite proof), and the command exits 2 with `passed: false` while a marker stands, in bhrain's grammar (case10 `[t0]`)
  - a test that drives bhrain's guard would test bhrain's guard runner from this repo, and would need a full route plus passage records in a temp dir; that belongs to bhrain's own suite
- **rework**: clean — a test can be added; no code changes
- **confidence**: 85%
- **where**: `declapract.upgrade.integration.test.ts` case1, case10
- **verdict**: reversed at review i004 (enroll-impl-behavior-intent): (a) taken. the cost was lower than guessed, since bhrain's public sdk (`rhachet-roles-bhrain/sdk/route`) passes stones and drives a temp route, and the guard's `$rhx` expands to `<repo>/node_modules/.bin/rhx`, so a shim there reaches this skill. `declapract.upgrade.guard.integration.test.ts` proves, through bhrain's own guard: a finished route reopens at `3.0` after refresh; a stand marker refuses passage; a fixed one passes. bite: the judge forced to pass → `[t2]` red
