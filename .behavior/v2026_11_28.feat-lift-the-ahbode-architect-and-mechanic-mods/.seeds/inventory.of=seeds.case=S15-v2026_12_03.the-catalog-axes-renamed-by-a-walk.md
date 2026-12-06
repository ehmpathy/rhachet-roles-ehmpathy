# S15: the catalog's axes, renamed by a walk

## .said
yeah, agreed. keyed-call is the odd one. its key names an act, not a resource. it may be better seen as a lock tactic that other compositions borrow than as a composition of its own. what happens if we do this? and why is it facet=key instead of facet=identity? and what does facet=read mean, vs facet=record? unclear. and how does this relate when the upstream tracks the entity vs tracks only an event? is that relevant here?

what does key-the-call even mean? and is lock === dedupe? or what

also, what lessons can we learn from the corrections above? why didnt we automatically detect these gaps?

also, claim is still a bit ambiguous. whats a clearer word?

i like it. but 'drive act' is ambiguous. clarify. yes, enbrief [the three tests for a walk]

its record vs its storage?

also, home=ours,upstream vs owner=internal|external

lets get a better termset for these; one, they're not symmetric. two, home is ambiguous

maybe even, enforcer=callee|caller

keeper=internal|external then. e.g., the database is external from the perspective of the operation, right? thats why we communicate with it. pushback though if you disagree. maybe i just dont understand this dimension well enough

and wouldnt enforcer work, since they enforce the consistency of the record?

yes! supply=native|bolton. or enforcer=native|bolton. wait. enforcer = supplier | converger? compare and contrast the options

cool. lets enbrief this as an example for term choice via dimensional decomposition too

keep-own-record -> set-own-record

## .settled
- the facets are `identity` · `record` · `exclusion`; `read` and `record` were one facet
- the second axis is `enforcer`, with values `supplier` and `converger`
- six tactics: `adopt-unique-key` · `assign-exid` · `get-from-supplier` · `set-own-record` · `exclude-via-idempotency-key` · `exclude-via-record-status`
- three compositions; a keyed call is an exclusion that a composition borrows, never a composition
- whether the supplier tracks the entity or only an event picks the enforcer of `record`
- a run of the converger is a "call"
- a dimensional walk has tests to run, cell by cell, before it is trusted
- the choice of the axis name is kept as an example of a term chosen by a walk

## .landed
| artifact | where |
|---|---|
| the catalog root, six tactics, three examples | `src/domain.roles/architect/briefs/practices/domain.operations/convergence/catalog.of=tactic.converger.*` |
| the facets, in the term | `convergence/define.converger.md` |
| the tests of a walk | `src/domain.roles/architect/briefs/practices/domain.discovery/howto.dimensional-decomposition.md` |
| the term-choice example | `domain.discovery/howto.dimensional-decomposition.example=axis-names-for-the-converger-walk.md` |
