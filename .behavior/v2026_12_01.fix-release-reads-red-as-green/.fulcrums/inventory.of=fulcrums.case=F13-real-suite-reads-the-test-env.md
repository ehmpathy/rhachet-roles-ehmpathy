# F13 — the real-gh suite reads its key under env test, not prep

## .the fork

- **a.** the real release suite fetches `EHMPATHY_SEATURTLE_GITHUB_TOKEN` under `--env test`, as every integration suite reads its keys
- **b.** align to `--env prep`, which the push's own unlock hints name, or try both envs

## .taken

a. `.agent/keyrack.yml` declares the key under both `env.prep` and `env.test`. the integration runner unlocks `ehmpath/test`, and ci exports env.test keys. prep is the env a live push runs against; a test reads test. the ConstraintError names the exact unlock (`--env test --key ...`), so a miss is never ambiguous.

## .rework

clean: one flag in `getToken` and its hint.

## .confidence

80%. the doubt: a developer who unlocked only prep sees a red real suite. the error names the fix, so that costs one command.

## .where

`src/domain.roles/mechanic/skills/git.release/git.release.real.integration.test.ts`, `getToken`.

## .verdict

open; disputed against mech-external-contracts nitpick.2, 5.3 round i001.
