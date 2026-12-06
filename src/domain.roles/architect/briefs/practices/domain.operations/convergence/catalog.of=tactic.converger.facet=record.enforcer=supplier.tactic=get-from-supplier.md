# catalog.of=tactic.converger.facet=record.enforcer=supplier.tactic=get-from-supplier

a member of `catalog.of=tactic.converger._`. facet `record`: where "what is" is known. enforcer `supplier`: the supplier's own record of the entity. the peer of `tactic=set-own-record`.

## .the move

keep no record of ours. get the resource from the supplier by its unique key, in the same call that takes the step.

- before the step: pick the step from what the get found. found and a findsert, no step; found and an upsert, only the steps that close the difference; absent, a create
- after the step: get it again, and return what the supplier has, never what was asked for

where the supplier takes a declared end, it does the compare itself: the converger makes no read at all.

## .when

the supplier tracks an **entity**: a customer, a role, a bucket. it persists, and it can be read by a unique key. a supplier that tracks only an event has no record to get: `tactic=set-own-record`.

## .why

one record, in the one place that is the truth, cannot disagree with itself. a copy of ours can lag it. and a read made in another operation, earlier, is stale by the time its step runs.

## .in our tools

- `getIamRole({ by: { unique: { name } } })`, then `setIamRole` picks create, update, tag, or untag from that one read
- absent returns null; only the supplier's "no such" error is caught, and every other error is thrown
- `setIamRole` returns `getIamRole(…)` after each create or update; after a create, it waits until the supplier can read its own write

## .the failures it prevents

- a caller reads in one operation, decides `create`, and hands that step down. a peer makes the resource in between: the create fails, or makes a twin
- a converger that returns its own input as the result: the caller trusts attributes the supplier changed, defaulted, or refused

## .relations

- `tactic=adopt-unique-key` — the key this read is made by
- `tactic=exclude-via-idempotency-key` — the exclusion on the create, where the supplier does not enforce the key
- `rule.forbid.imperative-escalations` — a step computed early and applied late
- `pattern=read-your-writes` (domain.transactions) — a caller sees its own write
