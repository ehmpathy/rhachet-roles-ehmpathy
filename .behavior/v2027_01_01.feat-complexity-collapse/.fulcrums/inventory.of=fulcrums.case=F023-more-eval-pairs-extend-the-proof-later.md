---
rework: clean
revoke: two-way
disputes: enroll-impl-behavior-intent/i005/nitpick.1
confidence: 75%
verdict: null
---
# F023 — more eval pairs extend the proof later

- fork: the review asks for a minimal pair (the same add with and without the line), a case that feeds the collapsed design back, a blocker-severity check on the positive cases, and a live run on more than one brain
- taken: dispute. the wish's two checks pass on four cases in both directions: a part that serves no promise gets "remove it", and an add with no rung line gets a blocker; the add with a rung line stays clean. a minimal pair and a repaired-design case each cost a paid live run and extend a proof that already meets the wish. they are the next extension of the suite
- reachable: yes. a reviewer could read the cache case as "caches look fine"
- rational: no. the two add cases differ in the one line the rule asks for, and the result flips with it
- relevant: no. the wish asks for the two checks, and both pass
- baseless: no. the eval ran 6/6 with 100% sensitivity and specificity
- reckless: no. a wrong dispute leaves a proof that a maintainer can extend with a case file
- orphaned: no. none, a case file is a small later change with no owner to hand it to
- rework: clean
- revoke: two-way
- where: `src/domain.roles/.evals/cases/arch-hazards-maintenance/`
