---
rework: clean
revoke: two-way
disputes: arch-hazards-behavior/i003/nitpick.3
confidence: 90%
verdict: null
---
# F010 — the fix hint names the verb the wrapper implements, again

- fork: the review says the hint `rhx review.eval rubrics` names a subcommand the cli lacks
- taken: dispute, as F007. the reviewer reads `cli.ts` alone; the hint names the command a maintainer types, and `rhx review.eval rubrics` ran in this pull and listed the rubrics
- reachable: no. a maintainer who runs the hint reaches the list
- rational: no. the command works as written
- relevant: yes, as a promise of the hint, and it is kept
- baseless: no. the command was run, and its output cited in F007
- reckless: no. a wrong dispute costs one hint line
- orphaned: no. none, the hint works as written
- rework: clean
- revoke: two-way
- where: `src/domain.roles/.evals/cli.ts` refusals
