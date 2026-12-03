# F16 — passage judges absence; the fix-vs-false-positive ledger rests on self review

- **the fork**: two reviewers (i004: enroll-impl-behavior-intent, enroll-impl-arch-defects) note the judge proves only that no marker stands, so a driver could delete a marker line with no fix. (a) judge absence; two self reviews grade each disposition, as shipped · (b) stone 2 snapshots the marker list, and a `3.0` judge requires one yield entry per snapshot marker, keyed on file + marker text
- **taken**: (a)
- **why**:
  - the wish's mechanism is for passage: the route never passes while a marker stands. (a) delivers it, proven through bhrain's own guard (`declapract.upgrade.guard.integration.test.ts`)
  - whether a deletion was a real fix is judgment: did the code change answer the marker's instruction? a ledger judge can prove an entry exists, never that the fix is sound, so it moves the gap one step and adds a second artifact format the driver must keep in sync
  - the two self reviews on `3.0` ask exactly that judgment, per entry, and cannot be waived (`rule.always.bear-every-self-review`)
- **rework**: clean — (b) adds a stone-2 emit and a second judge; no caller depends on (a)
- **confidence**: 80% — a ledger judge would catch a silent delete with no entry at all; the self review catches it only if the driver is honest about the yield
- **where**: `templates/3.0.address.review.markers.guard`; `templates/2.detect.hazards.stone`
- **verdict**: —
