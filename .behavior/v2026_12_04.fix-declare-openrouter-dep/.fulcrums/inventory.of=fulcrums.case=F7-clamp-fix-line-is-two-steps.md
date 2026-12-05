# F7 — the clamp's fix line is two steps

## .the fork

- **fix `set.package.install`** so `--for prod` moves an installed devDependency, then name that one command in the clamp (what the vision promised)
- **name what works today**: move the entry in `package.json`, then `rhx set.package.upgrade --package X --to V` to refresh the lockfile

## .taken, why

the two-step line. the one-command line the vision drew refuses today (`package already installed`); a fix to that skill changes its contract, tests, and snapshots, which fails CLEAN for this pr. the defect is caught as `.dream/v2026_12_04.fix.set-package-install-cannot-move-dev-to-prod.md`.

## .rework

clean — one template string in `asRuntimeImportsUndeclaredMessage.ts`, once the skill moves packages.

## .confidence — 85%, why not higher

a reviewer may prefer the skill fixed here, so the clamp ships its best line on day one.

## .where

`src/.test/asRuntimeImportsUndeclaredMessage.ts` (`asFixLines`)
