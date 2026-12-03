# F24 — acceptance covers `markers` red and green; `init` refresh and the fault journeys stay at integration

- **the fork**: a reviewer (i002: ergo-acceptance-journey-coverage) asks for an acceptance journey for the `init` refresh and for the `markers` fault journeys. (a) acceptance covers the `markers` verdict only; `init` and the faults stay at integration, where each fault is forced by a stub · (b) add acceptance cases for the `init` refresh and the faults
- **taken**: (a)
- **why**:
  - an acceptance case cannot force a git or bind fault without a stub, and a stub is what the acceptance grain forbids
  - the `init` refresh needs a bound route, which needs the bhrain bind to run against the temp repo; the guard suite already drives the real bhrain engine through the refreshed route
  - no acceptance case runs on this machine (F23), so each added case would be a second unrun test
- **rework**: clean — add the cases once the keys let a run prove them
- **confidence**: 60%
- **where**: `blackbox/declapract.upgrade.markers.acceptance.test.ts`
- **verdict**: —
