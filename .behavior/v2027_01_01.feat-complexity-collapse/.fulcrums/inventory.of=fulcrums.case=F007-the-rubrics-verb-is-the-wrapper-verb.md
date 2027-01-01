---
rework: clean
revoke: two-way
disputes: ergo-friction-hazards/i001/blocker.2
confidence: 90%
verdict: null
---
# F007 — the fix hint names the verb the wrapper implements

- fork: the review says the hint `rhx review.eval rubrics` names a subcommand the cli lacks, since its usage text says `list`
- taken: dispute. `rhx review.eval rubrics` ran in this round and listed the rubrics, so the wrapper implements it. the usage text names the cli behind the wrapper, and the hint names the command a maintainer types. both are right at their own seat
- reachable: no. a maintainer who runs the hint reaches the list
- rational: no. the command works as written
- relevant: yes, as a promise of the hint, and it is kept
- baseless: no. the command was run, and its output cited
- reckless: no. a wrong dispute costs one hint line
- orphaned: no. none, the hint works as written, and the split of the compare message into two is a taste that leaves no work
- rework: clean
- revoke: two-way
- where: `src/domain.roles/.evals/cli.ts` refusals
