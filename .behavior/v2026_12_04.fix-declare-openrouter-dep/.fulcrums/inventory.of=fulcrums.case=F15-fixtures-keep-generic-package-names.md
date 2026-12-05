# F15 — the specifier fixtures keep generic package names

## .the fork

peer review (repo-rules nitpick.1) asks the new fixtures to draw package names from the seaturtle palette (`@reef/board`, `wave-report`) in place of `pkg-a`, `pkg-require`, `@scope/pkg-scoped`, per `rule.require.seaturtle-themed-examples`.

options:

- **rename the fixtures** — themed names across 3 test files and 2 snapshots
- **keep the generic names** — each name labels the form it exercises

## .taken, why

keep. a fixture name here is a label for the import form under test: `pkg-reexport-type-only`, `pkg-dynamic`, `pkg-import-equals` read as the form itself, and a case failure names the form at once. a themed name (`@reef/board`) would hide the form behind the theme, and the reader would need the source line to learn which form a case exercises. the rule asks for a themed example where it reads just as clear, which these do not.

## .rework

clean — a rename of string literals and a snapshot refresh.

## .confidence — 60%, why not higher

the rule is a nitpick, and a reviewer may weigh a consistent palette above the form-in-the-name label. a themed prefix with the form kept as a suffix (`reef-dynamic`) would meet both.

## .where

- `src/.test/getAllValueImportSpecifiers.test.ts`
- `src/.test/asPackageNameFromSpecifier.test.ts`
- `src/.test/package.runtime-imports.integration.test.ts`
