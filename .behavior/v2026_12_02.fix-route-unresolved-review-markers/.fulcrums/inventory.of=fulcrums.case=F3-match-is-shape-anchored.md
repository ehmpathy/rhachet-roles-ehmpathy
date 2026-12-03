# F3 — a marker is matched by shape, not by bare text

- **fork**: any line that contains `@declapract:review` vs only lines where it opens a comment (`//`, `/*`, ` *`, `#`) or a json key
- **taken**: shape-anchored
- **why**:
  - this repo's own templates and tests will mention the marker; a bare text match would block this repo's own upgrade route forever
  - every emit site in declapract-typescript-ehmpathy `src/` opens a comment or a json key (read 2026-12-02, 129 matches)
- **rework**: clean — one regex
- **confidence**: 85% — a future codemod could emit a new shape; the clamp's per-shape cases would catch the drift only if updated
- **where**: the `markers` subcommand
- **verdict**: —
