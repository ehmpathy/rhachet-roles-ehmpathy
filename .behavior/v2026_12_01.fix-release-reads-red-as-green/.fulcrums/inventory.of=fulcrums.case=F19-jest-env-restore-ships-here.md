# F19 — the jest env git isolation is restored in this pr

## .the fork

- **a.** restore `GIT_CONFIG_GLOBAL`, `GIT_CONFIG_SYSTEM`, `GIT_TERMINAL_PROMPT`, and the drop of `RHACHET_CLONE_SERIAL` in `jest.integration.env.ts` (the first three in `jest.acceptance.env.ts`) in this pr
- **b.** leave the envs as #1388 left them; ship the restore in its own pr

## .taken

a. the practice upgrade (#1388, on main) dropped these lines. without them, 8 git-identity cases go red on a clone's machine (301 / 8 → 309 / 0 once restored), and a test push that inherits `RHACHET_CLONE_SERIAL` spawns a real pr-watch daemon. this route's verification could not reach green on its own suites without them. the pre-extant tests return to the env they were written under; no assertion changed. the template gap is caught upstream as the dream `v2026_12_01.reseed.jest-integration-env-git-isolation`.

## .rework

clean: drop the hunks from this pr and open them alone.

## .confidence

85%. the doubt: the restore touches every test's env, which is wider than the wish.

## .where

`jest.integration.env.ts`, `jest.acceptance.env.ts`.

## .verdict

retired: main carries the git isolation since #1463, so the jest env files in this pr match main. the `RHACHET_CLONE_SERIAL` drop is not needed here, since the push suite strips that var from each spawn itself. the reseed dream is retired with it; #1463 closed that gap upstream.
