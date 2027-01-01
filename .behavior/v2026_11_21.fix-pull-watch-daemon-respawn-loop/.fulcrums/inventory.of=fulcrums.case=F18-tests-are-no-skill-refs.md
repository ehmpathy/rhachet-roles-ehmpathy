# F18 — the mechanic boot drops tests and snaps beside a skill, not a budget raise

## .the fork

the two new pull-watch test files took the mechanic src boot to 30,004 of its 30,000 cap. the src measure lists every file under `skills/` in `<also>`, tests and snaps included; dist ships neither, so the linked boot a consumer loads holds none of them.

1. exclude them: `not: skills/**/*.test.ts`, `skills/**/*.snap` in `mechanic/boot.yml`
2. raise the cap
3. trim a say brief by 4 tokens

## .taken, and why

exclude (1). the cap guards what a consumer boots; a test or snap is no skill and no consumer boots it. the src measure falls to 27,725, which matches the linked boot's makeup, so a later test added beside a skill no longer moves the cap. a raise would spend headroom on files that never boot; a trim would cut a real brief to pay for them.

## .rework

clean: two lines in `boot.yml`; no brief or skill touched.

## .confidence

92%. the residue: rhachet itself should leave tests and snaps out of a skill ref list by default, and the architect and ergonomist boots still count theirs (caught as a reseed dream).

## .where

`src/domain.roles/mechanic/boot.yml` (`not:`); dream `.dream/v2026_11_29.reseed.rhachet-boot-skill-refs-skip-tests.md`

## .verdict

open
