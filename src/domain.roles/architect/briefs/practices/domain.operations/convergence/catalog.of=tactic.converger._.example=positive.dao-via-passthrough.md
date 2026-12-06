# catalog.of=tactic.converger._.example=positive.dao-via-passthrough

a composition from `catalog.of=tactic.converger._` · composition: passthrough · the supplier takes a declared end, and converges on the unique key itself · grain: communicator.

## .keeps

a declared end reaches a supplier that already converges, with no step of ours in between.

## .the move

pass the declared end through. the supplier does the compare itself: a put by key, a native upsert on a unique key, a declarative api. the converger adds naught but the cast to and from the supplier's shape.

## .the shape

a dao of ours, on a storage that keeps the unique key:

```ts
// daoSms.upsert: one statement; the storage compares by the unique key and picks insert or update
export const upsert = async (input: { sms: Sms }, context: { database: DatabaseContext }) =>
  asSms(await context.database.connection.query(sqlUpsertSms, asSmsRecord(input.sms)));
```

an object storage is the same shape: a put to one key is the declared end, and a second put of the same content changes naught.

## .the rules inside it

- **confirm the supplier compares.** a "put" that appends, or an "upsert" with no unique key behind it, is a step in an end's name
- **declare the unique key where the supplier keeps it** (`pattern=unique-constraint-on-natural-key`, domain.transactions)
- **add no read before the write.** the supplier's compare is atomic; a read of ours in front of it is a check-then-write (`rule.forbid.check-then-write`)

## .the hazards left

none of its own: the supplier's unique key refuses a twin, and the step is the record. a declaration older than the record is a separate hazard, cured by a versioned write (`rule.require.declarative-convergence`).

## .the failure it prevents

a `findByUnique`, an `if`, then an `insert`: two calls both read none, and both insert.

## .see also

- `catalog.of=tactic.converger._` — the catalog
- `pattern=upsert-on-natural-key` (domain.transactions) — the move at the write
