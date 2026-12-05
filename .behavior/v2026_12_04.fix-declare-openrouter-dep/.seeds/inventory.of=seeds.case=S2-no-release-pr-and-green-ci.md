# S2 — no release: open the pr, drive ci green, stop

## .said

> no release grant: a release of this repo waits on the commander review of the pr; open the pr, drive ci green, then stop.

## .settled

- outcome 3 (released) is out of this route's reach; a commander's pr review gates it
- the route's terminus is an open pr with green ci
- no `git.release --mode apply`

## .landed

| where | what |
|---|---|
| the pr | opened, ci green |
