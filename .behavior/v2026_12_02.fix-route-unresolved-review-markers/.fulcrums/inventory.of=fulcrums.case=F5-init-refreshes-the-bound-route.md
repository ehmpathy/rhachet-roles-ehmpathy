# F5 — `init` refreshes the bound route in place

- **fork**: (a) `init` refreshes the route bound to this branch · (b) a new `refresh` subcommand · (c) only a readme line that tells the driver to copy files by hand
- **taken**: (a)
- **why**:
  - the wish asks the extant route to pick up the change; (c) is a manual step a driver can skip, the same defect class as the marker itself
  - one verb a driver already knows; re-run is idempotent (`cp -f`)
  - a new `3.0` stone is the first unpassed stone in sort order, so the drive reopens there with no extra logic
- **sub-fork**: overwrite extant guards (`cp -f`) vs copy only absent files
  - taken: overwrite. copy-only would leave an old `3.4` guard with no backstop judge
  - cost: a guard a driver narrowed by hand is overwritten. `init` names each overwritten file so the loss is visible
- **guard on the bind**: refresh only when the bound path matches `.route/v*.declapract.upgrade`; a branch bound to another route kind gets a fresh dated route, as today. `rhx route.bind.get` prints `bound to: <path>` (read 2026-12-02)
- **rework**: clean — the refresh lives in `init.sh` alone
- **confidence**: 75% — the bound route comes from `rhx route.bind.get`; its stdout shape is a bhrain contract this repo would parse. a read of bhrain's bind file layout would be worse (a reach past its promise)
- **where**: `src/domain.roles/mechanic/skills/declapract.upgrade/init.sh`
- **verdict**: —
