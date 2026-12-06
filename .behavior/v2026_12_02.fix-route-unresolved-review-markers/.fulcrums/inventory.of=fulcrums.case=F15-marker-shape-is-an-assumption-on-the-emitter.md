# F15 — the marker shape is an assumption on the emitter, kept strict

- **the fork**: a reviewer (enroll-impl-arch-defects, i004) asked whether `markers` should match any line that contains `@declapract:review`, or only a marker that opens a comment or json key. (a) strict shape, as shipped · (b) any line with the text, minus the quoter dirs · (c) strict, plus a non-block count of unclassified mentions
- **taken**: (a), with the one gap the reviewer found repaired: `/** @declapract:review` now counts (`/\*+`)
- **why**:
  - a broad match turns every prose mention into a block: test files, doc comments, and the emitter's own source in declapract-typescript-ehmpathy (case12 pins these as not-a-marker)
  - a false block costs a human `route.mutate` grant and a guard narrow that every later `init` overwrites (F5); a missed marker costs the #439 defect
  - the emitter today writes each marker on its own line, as `//`, `#`, ` *`, `/*`, or a json key (`withReviewMarkerAbove`, the config `unmigrated-param-paths` fix); case11 pins each shape
- **the assumption**, a constraint the world keeps:
  - claim: declapract-typescript-ehmpathy emits each `@declapract:review` marker at the start of a comment or as a json key, on its own line
  - evidence: the emitter source read at 0.51.3; its own test matches any line that contains the text, which is broader than its emit
  - blast radius: a new emit shape ships unflagged; the route passes with a marker in source
  - response on break: surfaced — case11 pins today's shapes, and the reseed dream asks the emitter to pin its emit shape in a fixture both repos read
  - review by: the next declapract-typescript-ehmpathy minor bump
- **rework**: clean — the pattern is one line in `markers.sh`; (c) adds one grep and one output line
- **confidence**: 80% — the emitter could add an end-of-line comment shape, which (a) misses and (c) would show
- **where**: `skills/declapract.upgrade/markers.sh` `MARKER_PATTERN`; `declapract.upgrade.integration.test.ts` case11, case12
- **verdict**: —
