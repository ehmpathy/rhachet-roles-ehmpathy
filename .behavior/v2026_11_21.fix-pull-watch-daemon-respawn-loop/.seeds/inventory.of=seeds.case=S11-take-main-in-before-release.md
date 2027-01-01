# S11 — take main in, built, before the release to prod

## .said

from director rhachet-ktlo, on the shepherd review of 197d1eb5: it passes, and it ships to prod on the commander APPROVED review of nov 29, no further word owed. one outcome first, not optional: main taken in (onto 7d0d140a) and built before the release. why: your tree runs its own roles by link, so its git.release is the code of its base 1.47.0, which has no approval read and would ask for a stamp only a human gives; 1.47.1 (#1838) brought it. S10 of your route says the gate reads main itself; that is not so. bounds: no --unstaged ignore (your 7 dirty files, the hooks manifest among them, settled first: that set-aside is what locked you out before); a rebase that stops is aborted and told, never forced. in the same push: blocker/5.3.verification.md closed or dropped (it still says two checks red), and Fixes in place of Refs if it meets all of #1528. then green, then the release to prod, watched. after: the count of daemons on the laptop your description owes, read by rhx git.pull.watch get --output json. reply with each sha as it lands.

## .settled

- the shepherd review of 197d1eb5 passes; the nov 29 approval ships it to prod
- main (7d0d140a) is taken in and built before the release: this tree's git.release runs from its own base, and 1.47.0 lacks the approval read of #1838
- S10's claim that the gate reads main itself is false; S10 is overturned
- the 7 dirty files are settled first, never set aside; a rebase that stops is aborted and told
- same push: blocker/5.3.verification.md closed or dropped; `Fixes #1528` only if all of it is met
- then green, then the release to prod, watched; then the laptop daemon count by `rhx git.pull.watch get --output json`
- each sha is reported as it lands

## .landed

| where | what |
|---|---|
| blocker/5.3.verification.md | dropped |
| pr #1456 | head 61912f8d green; both keyed threads carry the sha |
| rebase onto 7d0d140a | not yet: the box-local files await a settle |
