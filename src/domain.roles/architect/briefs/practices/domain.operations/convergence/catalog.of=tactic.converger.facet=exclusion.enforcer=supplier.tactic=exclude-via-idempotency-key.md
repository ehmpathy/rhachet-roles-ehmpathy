# catalog.of=tactic.converger.facet=exclusion.enforcer=supplier.tactic=exclude-via-idempotency-key

a member of `catalog.of=tactic.converger._`. facet `exclusion`: what lets only one of two calls take the step, while the record cannot yet show it. enforcer `supplier`: the supplier excludes a repeat, by a key we pass. the peer of `tactic=exclude-via-record-status`.

## .the move

pass an idempotency key with the request that takes the step. build the key from the request: the unique key and the payload. the supplier keeps each key with its first request and result, for a window. it answers a repeat of that request with the first result.

```ts
await context.payments.customers.create(asCustomerCreate(customerDesired), {
  idempotencyKey: asHashSha256(serialize(customerDesired)),
});
```

where a record of ours fixes the payload, its key names the request: pass the record's `exid`.

where the supplier enforces the unique key itself, no idempotency key is owed: its unique constraint refuses the twin create, and the converger reads again.

## .what the key is

the supplier's own short memory of an **event**. it names a request, not a resource, and the supplier forgets it after a window. so it excludes, and never records: it stops a repeat that arrives soon, and it cannot answer "what is" a week later.

## .the bound

the exclusion covers repeats of **one request**, inside the window. it does not cover:

- two calls with one unique key and two payloads: two keys, and both steps land
- a repeat after the window

so it never enforces `identity`. a key built from the unique key alone does not widen the bound: the supplier pins that key to its first request, replays a failure, and refuses a corrected payload, until the key expires (`rule.forbid.idempotency-keys-as-unique-keys`).

## .why

the record cannot show a step that is underway. two cases reach the step twice with one request: two identical calls at once, and a retry after a crash that came before the outcome was recorded. in both, each call sends one key, and the supplier lets one step land. the exclusion sits where the write lands, so no path of ours can skip it.

## .the rules inside it

- **build the key from the request.** a retry repeats it; a corrected request does not
- **never a random key per call.** a key that changes on retry dedupes naught
- **know the key's life.** past the window, only a record dedupes: the supplier's (`tactic=get-from-supplier`), or ours (`tactic=set-own-record`)
- **know the key's bound.** where two payloads for one unique key must not both land, a unique key enforces that, never this key

## .the failure it prevents

a timeout after a create succeeds, then a retry, then two customers for one surfer.

## .relations

- `tactic=adopt-unique-key` · `tactic=assign-exid` — what enforces `identity`, which this key cannot
- `tactic=set-own-record` — the crash window this closes, for a record of ours
- `pattern=idempotency-key` (domain.transactions) — the move at the write, with its sources
