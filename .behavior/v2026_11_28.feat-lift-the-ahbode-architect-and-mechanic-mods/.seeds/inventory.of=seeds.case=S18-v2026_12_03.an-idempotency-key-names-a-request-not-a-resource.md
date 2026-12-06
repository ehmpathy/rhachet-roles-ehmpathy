# S18: an idempotency key names a request, not a resource

## .said
examples should declare example={positive,negative}.$slug. enrule that and dispatch into librarian too

and we should relate that 'attempted' pattern to async task retry after 15min of attempted, too, right?

btw, the stripe idempotency key is not a unique key though, right? so why did those get blurred here?

in that stripe example, the reason the create includes non unique key in idempotency key is because if you attempt to create the customer with invalid args, then the idempotency key will replay that failure till it ttls. is that clear? thats why idempotency key is not always usable as an exclusion or identity enforcer

lets just create a precedents zoomin doc like we had for invariants

## .settled
- an example file declares its polarity in its name: `example=positive.$slug` or `example=negative.$slug`
- a record stuck in `ATTEMPTED` is retried after a timeout, as an async task is
- an idempotency key is not a unique key. it names one request, payload included. the supplier pins it to the first request and its result until it expires, so a key built from the unique key alone replays a failure and refuses a repair
- so an idempotency key never enforces `identity`, and its `exclusion` covers only repeats of one request
- the precedents of the converger get a reference brief of their own, graded, with converge and contrast

## .landed
| artifact | where |
|---|---|
| the polarity rule | `.agent/repo=.this/role=any/briefs/rule.require.examples-declare-their-polarity.[rule].md` |
| the async-task relation | `src/domain.roles/architect/briefs/practices/domain.operations/convergence/catalog.of=tactic.converger.facet=exclusion.enforcer=converger.tactic=exclude-via-record-status.vs=async-task.md` |
| the key rule | `convergence/rule.forbid.idempotency-keys-as-unique-keys.md` |
| its example | `convergence/rule.forbid.idempotency-keys-as-unique-keys.example=negative.customer-create-pinned-by-a-key-from-the-email-alone.md` |
| the tactic, with its bound | `convergence/catalog.of=tactic.converger.facet=exclusion.enforcer=supplier.tactic=exclude-via-idempotency-key.md` |
| the precedents | `convergence/ref.converger.precedents.md` |
| the passages read | `appendix/5.5.precedent.convergence.md` |
