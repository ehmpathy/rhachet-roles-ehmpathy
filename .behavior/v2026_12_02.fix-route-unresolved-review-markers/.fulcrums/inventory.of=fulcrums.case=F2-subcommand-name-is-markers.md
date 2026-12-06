# F2 — subcommand `rhx declapract.upgrade markers`

- **fork**: a subcommand of the extant skill vs a separate skill; name `markers` vs `check` vs `verify`
- **taken**: subcommand `markers`, read-only, exit 0 = none, exit 2 = some
- **why**:
  - the marker is a declapract.upgrade concept; one skill keeps one permission rule and one `--help`
  - `markers` names what it lists; `check` names neither what nor against what
- **rework**: clean — a rename in the dispatcher, two guards, one test
- **confidence**: 80%
- **where**: `src/domain.roles/mechanic/skills/declapract.upgrade.sh`
- **verdict**: —
