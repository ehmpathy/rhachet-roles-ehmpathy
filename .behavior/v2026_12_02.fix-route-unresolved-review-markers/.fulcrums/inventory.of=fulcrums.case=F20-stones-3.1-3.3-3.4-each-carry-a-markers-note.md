# F20 — stones 3.1, 3.3, 3.4 each carry a `## markers` note

- **the fork**: i005 asked for text from `3.1` to `3.4` that names markers (the judge alone is a mechanism the driver meets only at refusal). i006 asks to cut the `3.1`/`3.3` copies down to one shared line or drop them, since the `3.4` judge is the backstop. (a) keep a note in each of the three stones · (b) one shared line, or none
- **taken**: (a)
- **why**:
  - a note on the stone a driver reads at the moment of the codemod re-run is the only place that tells them to check before the refusal
  - the note names the `3.4` guard, not a count of stones, so a renumber does not falsify it
  - cut later is cheap; a missed note costs a refusal at the last stone
- **rework**: clean — delete the `## markers` sections
- **confidence**: 70% — two reviewers pull opposite ways
- **where**: `templates/3.1.repair.test.defects.stone`, `3.3.repair.cicd.defects.stone`, `3.4.reflect.cicd.defects.stone`
- **verdict**: —
