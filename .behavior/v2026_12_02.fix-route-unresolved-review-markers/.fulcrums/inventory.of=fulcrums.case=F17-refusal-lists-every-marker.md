# F17 — the refusal lists every marker, in full

- **the fork**: a reviewer (i004: enroll-impl-behavior-intent) notes the repo behind the wish had 89 markers, so a refusal runs ~180 lines per stream. (a) list every marker with its text, as shipped · (b) cap the list, or group by file, with a count
- **taken**: (a)
- **why**:
  - the list is the work list: each marker names its own fix, and the driver must address each one. a cap hides the very lines the driver must act on, and sends it to a second command to find them
  - the refusal fires once per pass attempt; the count falls as markers are fixed, so the output shrinks with the work
  - stderr carries the same text so a log keeps it; the judge artifact keeps what the guard read
- **rework**: clean — a cap or a group is a change inside `markers.sh`'s report section
- **confidence**: 80%
- **where**: `skills/declapract.upgrade/markers.sh` report section
- **verdict**: —
