# F12 — the husky hooks are declapract output, so their defects are fixed at the source

## .the fork

the ride-along upgrade (seed S1) regenerates `.husky/*` from `declapract-typescript-ehmpathy@0.50.0`. peer review raised findings against that output:

- `check.lockfile.sh` reads `git diff HEAD@{1} HEAD 2>/dev/null` and reads every fault as "no prior HEAD" (r2 blocker.1, r9 blocker.2)
- the yalc check is skipped with no notice when yalc is absent (nitpicks)
- the new hook renders for secrets, yalc, lockfile, and timestamp lock, and the many new timestamp forms, have no test of their own (r9 blocker.5, blocker.6)

options:

- **edit `.husky/*` here** — fix the lockfile read, add a skip notice, write a suite per hook
- **leave the generated files as shipped, and carry the defects upstream** — a dream to the template that owns them

## .taken, why

leave them, and dispute the blockers. the files are generated: the next `declapract.upgrade` overwrites any local edit, so a fix here lasts until the next upgrade and then reverts with no signal. the defects are real, and the cure sits in the template (`declapract-typescript-ehmpathy`), where one fix serves every repo that carries these hooks.

the one test this repo owns for a hook, `check.timestamps.integration.test.ts`, follows the upgraded render and stays green.

## .rework

clean — a local edit of a hook is one commit. the cost of the edit is the revert on the next upgrade, which is why the fix belongs upstream.

## .confidence — 70%, why not higher

the lockfile read can mislabel a git fault, which is a real failhide. a reviewer may weigh "ships a known failhide" above "a local edit reverts". the fix is small if the council rules for it.

## .where

- `.husky/check.lockfile.sh`, `.husky/check.yalc.sh`, `.husky/check.secrets.sh`, `.husky/check.timestamps.lock.sh`, `.husky/check.timestamps.sh`
- upstream carry: `.dream/v2026_12_04.fix.husky-hooks-failhide-and-untested-renders-upstream.md`
