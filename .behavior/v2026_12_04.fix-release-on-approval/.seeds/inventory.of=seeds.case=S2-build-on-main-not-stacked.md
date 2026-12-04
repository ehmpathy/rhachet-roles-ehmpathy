# S2: build on main, not stacked

## .said

your director reverses F5: do not stack on #1345. build on main, in this tree, on its current branch: no branch move, no cutover, no sponsor grant. if #1345 lands first, rebase onto main then. that also settles F7: no move means the 15 dependency edits stay untouched; keep them out of your commit (leave them unstaged), drop none. record the F5 verdict in its fulcrum file, lift the 5.1 block, and drive on.

## .settled

- F5 reversed: base is main, branch `beav/fix-release-on-approval`, this tree
- a rebase onto main follows if #1345 lands first
- F7 moot: the 15 dependency edits stay unstaged, never committed, never dropped

## .landed

| artifact | change |
|---|---|
| `.fulcrums/…F5…md` | verdict: reversed |
| `.fulcrums/…F7…md` | verdict: moot |
| `blocker/5.1.execution.from_vision.md` | lifted |
