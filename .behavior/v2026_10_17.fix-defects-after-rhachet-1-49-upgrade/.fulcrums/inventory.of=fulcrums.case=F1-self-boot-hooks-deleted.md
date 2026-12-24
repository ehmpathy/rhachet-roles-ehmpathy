# F1: the four `rhachet roles boot` onBoot hooks are deleted, not version-gated

## the fork

- **A (taken)** — delete the hooks from architect, ergonomist, and mechanic (two: `.this/any`, mechanic)
- **B** — keep them, gated by a minimum rhachet version, for consumers on a rhachet without boot.md

## taken, and why at the time

rhachet 1.49.2's `repo introspect` refuses the hooks, so the build fails with them in place. boot.md
already renders every enrolled role's briefs (this session's boot shows architect, ergonomist,
mechanic, and `.this/any`), so the hooks load the same briefs twice. this repo pins rhachet 1.49.2.

## rework

clean — restore four hook entries and one test assertion.

## confidence, and why it is low

85%. a consumer repo that pins a rhachet older than boot.md would lose these roles' briefs at boot
once it upgrades this package. the peer dependency floor was not checked.

## where

- `src/domain.roles/architect/getArchitectRole.ts`
- `src/domain.roles/ergonomist/getErgonomistRole.ts`
- `src/domain.roles/mechanic/getMechanicRole.ts`
- `src/domain.roles/mechanic/getMechanicRole.test.ts` (now clamps: no `roles boot` hook)

## verdict

awaits council.
