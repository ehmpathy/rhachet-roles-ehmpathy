# F4 — the judge sits on `3.0` and on the last guard `3.4`

- **fork**: judge on `3.0` only vs `3.0` + the last stone vs every guard after `3.0`
- **taken**: `3.0` + `3.4`
- **why**:
  - `3.0` gates the stone that owns the work
  - a repair at `3.1`–`3.3` may re-run `declapract apply` and re-add a marker; `3.4` is the route's end, so the backstop there makes "the route never passes with a marker" literal
  - every guard would add judge runs for no extra coverage of the end
- **rework**: clean — one line per guard
- **confidence**: 80%
- **where**: `templates/3.0.address.review.markers.guard`, `templates/3.4.reflect.cicd.defects.guard`
- **verdict**: —
