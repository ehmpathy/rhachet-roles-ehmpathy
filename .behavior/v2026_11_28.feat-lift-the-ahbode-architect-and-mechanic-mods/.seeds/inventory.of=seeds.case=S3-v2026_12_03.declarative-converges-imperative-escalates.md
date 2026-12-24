# S3: declarative operations converge; imperative operations escalate

## .said
hey, new rules to add in the meantime; for architect, fundamentally - forbid.imperative-escalations, require.declarative-convergence. the fundamental philosophical point to also enbrief and cross ref between the three for domain operations is that declarative operations always converge. and, you can check whether they're stale and no longer applicable too. so it makes idempotency trivial and eliminate whole swaths of hazards. whereas idempotent operations always escalate. they stack on each other on replay without careful adhoc idempotency mechanisms. knawmean?

is there precedent from research to back this?

and can we enbrief this immediately?

## .settled
- architect gains `rule.forbid.imperative-escalations`, `rule.require.declarative-convergence`, and a philosophy brief, each cross-cited to the other two, in `domain.operations/`
- the claim: a declarative operation converges on replay and can check whether its declaration is stale; idempotency follows from the shape, and whole hazard classes vanish
- "whereas idempotent operations always escalate" is read as **imperative** operations: the sentence contrasts them with declarative ones, and the escalation it describes is the absence of idempotency
- the briefs carry research precedent
- they land now, in pr #1556, booted as fundamentals

## .landed
| artifact | where |
|---|---|
| philosophy, forbid, require | `src/domain.roles/architect/briefs/practices/domain.operations/` |
| boot placement | `src/domain.roles/architect/boot.yml` |
