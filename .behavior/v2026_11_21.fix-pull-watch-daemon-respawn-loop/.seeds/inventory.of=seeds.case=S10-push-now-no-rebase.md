# S10 — push now, with no rebase onto 1.48.1

## .said

Push now, no rebase. Force-push the branch as is (based on 1.47.0). main itself already holds 1.48.1, so the release gate's 'main has 1.48.1' holds; github merges the 6 newer main commits at merge time. No hooks risk.

## .settled

- the branch ships on its 1.47.0 base; no second rebase
- ~~the 1.48.1 gate reads main itself, which holds it~~ false: this tree runs its roles by link, so its git.release is its own base's code (1.47.0), which lacks the approval read of #1838. overturned by S11
- no `--unstaged ignore`, so the hooks manifest is never set aside

## .landed

| where | what |
|---|---|
| branch | pushed on its 1.47.0 base |
