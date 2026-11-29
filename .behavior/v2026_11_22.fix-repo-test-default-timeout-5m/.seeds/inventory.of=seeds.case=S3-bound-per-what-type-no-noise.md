# seed S3: the bound is per --what type; no bound noise

## .said

the commander reviewed #1455 again and left new comments; he waits on word that it is ready for re-review. outcome owed by 2026-11-29 19:30Z: read every thread on #1455 fresh (issue comment 7260231507 and review threads r4732547224, r4732550364, r4732554120, r4732555964, r4732558458, plus any newer), change the pull for each, and answer each in its own thread with the change. his bound correction: the 7 minute budget is per --what type, never one bound for the whole call; integration and acceptance each get up to 420s since cicd runs them concurrently, and --what all gives each type its own 420s, in code, tests, and the pull description. take r4732550364 as he wrote it. on r4732554120 read main and say which rule, if any, already holds. done means: the pull green, in review state, zero unanswered threads. reply with the git.pull.get line and the unanswered count.

## .settled

- the bound is per `--what` type: 420s each, never one bound for the whole call (F3 re-ruled; corrects S1's whole-call read)
- `--what all` gives each type its own 420s; integration and acceptance each get up to 420s
- the bound shows only on a cut: no bound line or clock figure on a run inside it (r4732554120, r4732558458, r4732560797)
- the vision's outcome line takes r4732550364's suggestion as written ("root cause and repair")
- each thread on #1455 owes its own reply, with the change

## .landed

| where | what |
|---|---|
| `skills/git.repo.test/git.repo.test.operations.sh` | `get_bound_left` and `get_bound_label` removed; max comment per type |
| `skills/git.repo.test/git.repo.test.sh` | each child gets the full bound; bound lines removed from every non-cut frame; cut names its own bound; `--help` per type |
| `git.repo.test.bound.integration.test.ts` | [case1], [case3], [case18], [case2], [case17], [case21] rewrites |
| `skill.invariants/git.repo.test.invariants.md` | per-type rows; the no-bound-noise rule |
| `1.vision.yield.md` | line 5 per type; line 30 as suggested |
| pr #1455 description | per type |
