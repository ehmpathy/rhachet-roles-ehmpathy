# F8: how the lift skill is proven

## .the fork
`rule.require.jest-tests-for-skills` asks a jest test beside each shell skill. the lift skill lives in `.agent/repo=.this/role=any/skills/`, and `jest.integration.config.ts` excludes `!**/.agent/**` from `testMatch` and `<rootDir>/.agent/` from the haste index, on purpose: `.agent/` keeps caches and brain dirs with foreign test suites.
- (a) no jest test; prove each path by a hand run recorded in the execution yield, as the 10 extant `.this` skills do (none has a test)
- (b) a jest test under `src/` that spawns the `.agent/` skill by path, against a peer repo in a temp HOME
- (c) widen jest's `testMatch` to one `.this` path: a config change whose cost reaches every run

## .taken
(b). the vision's catalog marks the lift's paths as critipaths (C22, C23, C24, C37, case=9), and a critipath owes a real test by verification. the skill reads its clone at `$HOME/git/<org>/<repo>`, so a temp HOME with a real git repo makes the test hermetic with no config change. `src/infra/skills.this/lift.files.from.repo.integration.test.ts` covers plan, apply, verify, drift with its one-file fix, diff, ten refusals, and `--help`, each asserted and snapped.

## .rework
clean: the test sits outside the shipped tree's runtime and touches no skill code; a move under `.agent/` later needs one `testMatch` line.

## .confidence
90%. `src/infra/` is a home for repo tools' tests by precedent of its peers, not by a declared rule.

## .where
`.agent/repo=.this/role=any/skills/lift.files.from.repo.sh` · `src/infra/skills.this/lift.files.from.repo.integration.test.ts`

## .verdict
open
