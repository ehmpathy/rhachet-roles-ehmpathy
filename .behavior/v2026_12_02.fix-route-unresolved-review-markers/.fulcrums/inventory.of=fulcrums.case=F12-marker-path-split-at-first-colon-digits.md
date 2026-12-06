# F12 — a marker's `git grep -n` line splits at the first `:<digits>:`

- **the fork**: a path that contains `:<digits>:` would misread. (a) split on NUL via `git grep -z` · (b) split at the first `:<digits>:`, and say so
- **taken**: (b)
- **why**:
  - a bash variable cannot contain a NUL byte, so `-z` output needs a second pass through `tr` or a read loop with `-d ''`, and the text column could still contain any byte
  - the split only shapes the DISPLAY of an entry. the COUNT, and so the verdict (`passed:` and the exit code), comes from the line count, which a colon in a path cannot change
  - declapract emits markers into source files under `src/`, `config/`, and the repo root; no such path contains `:<digits>:`
  - the limit is stated in the `.note` on `print_marker_entry`
- **rework**: clean — one function
- **confidence**: 90%
- **where**: `declapract.upgrade/markers.sh` `print_marker_entry`
- **verdict**: —
