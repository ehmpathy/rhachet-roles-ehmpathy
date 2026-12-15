# seed S2: the tree's upgrade rides as its own chore commit

## .said

Separate chore commit (Recommended) — commit the upgrade into this pr as its own chore(deps) commit ahead of the fix; it can be dropped from the pr to revert, and the pr body says it rides along.

## .settled

- the uncommitted dependency upgrade ships in this pr as a separate `chore(deps)` commit, ahead of the fix commit

## .landed

| where | what |
|---|---|
| `.fulcrums/…case=F5-…` | verdict A |
| the pr | a `chore(deps)` commit, then the fix commit |
