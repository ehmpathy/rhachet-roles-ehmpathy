# S1 — the upgrade ships with the fix

## .said

> ship the upgrade with this fix (routine bumps ride along) and pin each brain at the version your tests run against in this tree; say which.

## .settled

- F4 ruled: the uncommitted dependency upgrade in the worktree rides in this pr
- each brain package in `dependencies` is pinned at the version installed in this tree's node_modules, which the tests run against
- the pinned versions are reported back to the wisher

## .landed

| where | what |
|---|---|
| `.fulcrums/inventory.of=fulcrums.case=F4-uncommitted-upgrade.md` | verdict recorded |
| `package.json` | brain pins |
