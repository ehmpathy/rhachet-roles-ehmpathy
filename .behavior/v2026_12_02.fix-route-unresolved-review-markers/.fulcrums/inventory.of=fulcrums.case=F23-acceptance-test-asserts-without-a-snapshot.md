# F23 — the acceptance test asserts without a snapshot, unrun here

- **the fork**: the new `blackbox/declapract.upgrade.markers.acceptance.test.ts` cannot run on this machine: its jest setup strictly requires two keyrack keys (`OPENROUTER_API_KEY`, `EHMPATHY_SEATURTLE_GITHUB_TOKEN`) that are absent. (a) keep it with explicit assertions only, no snapshot to write blind · (b) drop it
- **taken**: (a)
- **why**:
  - a reviewer owes the journey at the contract entry; the integration suite already snaps the same output
  - a snapshot written blind would be a guess; CI has the keys and runs it
- **rework**: clean — add the snapshots after a run with the keys
- **confidence**: 65% — the test is unrun, so its fixture may need a fix in CI
- **where**: `blackbox/declapract.upgrade.markers.acceptance.test.ts`
- **verdict**: —
