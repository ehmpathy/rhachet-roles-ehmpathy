---
rework: clean
revoke: two-way
disputes: enroll-impl-arch-defects/i004/blocker.2
confidence: 80%
verdict: null
---
# F013 — the harness migration covers the rubric this pull proves

- fork: the review says the eval-harness change is wish-external and leaves the other five rubrics on the absent brain
- taken: dispute, as F005. the wish's done-when is two checks on a review, and the eval is the proof of them; it cannot run on a brain that is absent, so the harness change is the minimum for the proof. the other rubrics are named in CL002, and the move of the harness out of `domain.roles` is CL003
- reachable: yes, for the other rubrics
- rational: no. the other rubrics have no case in this pull
- relevant: no. the promise of this pull is the two rules and their proof
- baseless: no. the eval ran 6/6 with the change
- reckless: no. the other rubrics fail loud on the absent brain, and the fail names it
- orphaned: no. none, CL002 and CL003 name the rest
- rework: clean
- revoke: two-way
- where: `src/domain.roles/.evals/`, `.cascades/CL002`, `.cascades/CL003`
