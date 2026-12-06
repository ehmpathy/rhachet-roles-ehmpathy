# F18 — init keeps its two copy loops, with transformers inline

- **the fork**: a reviewer (i004: enroll-impl-arch-defects) asks to merge `init`'s refresh and fresh copy loops into one `setRouteFromTemplates`, and to split the transformers into `declapract.upgrade/*.operations.sh`. (a) keep both loops and the inline transformers, as shipped · (b) merge and split now
- **taken**: (a), with the split caught as a dream (`v2026_12_02.repair.declapract-upgrade-operations-split`)
- **why**:
  - both loops read one list, `TEMPLATE_NAMES`, so the set of files cannot drift between them; they differ only in what each reports
  - the reviewer's hazard: a same-day re-run on an unbound branch overwrites the dated route's guards with no report (case14 `[t1]`). that path is the fresh route path, which this wish did not change; a bound branch now takes the refresh path and names every overwrite
  - the transformers are tested through each subcommand (cases 10–25 + the guard test); a split changes no behavior and touches every subcommand file, so it fails CLEAN for this diff (`rule.always.fix-forward-under-scouts-honor`)
- **rework**: clean — a pure refactor inside `skills/declapract.upgrade/`
- **confidence**: 85%
- **where**: `skills/declapract.upgrade/init.sh`
- **verdict**: —
