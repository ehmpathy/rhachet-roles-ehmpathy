---
rework: clean
revoke: two-way
disputes: enroll-impl-arch-defects/i004/nitpick.2
confidence: 80%
verdict: null
---
# F019 — a null lookup is a normal answer

- fork: the review says `getOneRoleOfRubric` returns null and both callers re-test `!role`, so a lookup that throws would remove the double check
- taken: dispute. an unknown rubric is a normal answer for a flag a maintainer types, and the caller prints a refusal with the fix; a throw would move that refusal into the lookup. the test for the null case keeps the contract plain
- reachable: yes. both callers test the null
- rational: no. one null test per caller is a line, and the two callers print two messages
- relevant: no. the promise of the lookup is the role of a rubric or none
- baseless: no. the callers and the test were read
- reckless: no. a wrong dispute costs one line
- orphaned: no. none, the null test is the contract and leaves no work
- rework: clean
- revoke: two-way
- where: `src/domain.operations/evals/getOneRoleOfRubric.ts`
