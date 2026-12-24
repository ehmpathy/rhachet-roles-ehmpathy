# catalog.of=tactic.converger.facet=exclusion.enforcer=converger.tactic=exclude-via-mutex

a member of `catalog.of=tactic.converger._`. facet `exclusion`: what lets only one of two calls take the step, while the record cannot yet show it. enforcer `converger`: the converger excludes the twin, by a lock of its own on the unique key. a peer of `tactic=exclude-via-record-status`, for a converger that keeps no record.

## .the move

wrap the read and the step in one mutex, keyed on the resource's unique key, over a cache that every caller shares.

```ts
// inside setCustomer: one call at a time per email
return withSimpleMutex(
  async () => {
    const customerFound = await getCustomer({ by: { unique: { email: customerDesired.email } } }, context);
    if (customerFound) return customerFound;
    return createCustomer({ customerDesired }, context); // passes the idempotency key, built from the request
  },
  { key: `payments.customer:${customerDesired.email}`, cache: context.cache },
)();
```

the second call waits, then reads, and finds what the first made.

## .when

get then set, at a supplier that lets us search by a unique key and does not enforce it. `exclude-via-idempotency-key` covers a repeat of one request there; this covers what that key cannot: two calls at once with one unique key and two payloads.

## .the precondition — a strongly consistent read

usable **only** where the supplier offers a read by the unique key that reflects every write the moment it lands.

the lock orders the calls; it records naught. the second call learns "it landed" from its read alone. where that read lags, the second call finds none and creates, lock or no lock, and no one ever knows which calls were at risk: the lock looks like it works until the day it does not.

| the supplier's read by the unique key | then |
|---|---|
| strongly consistent | this tactic closes the window |
| lags its writes, or its consistency is not declared | never this tactic. keep a record of ours, unique on the key: it says "it landed" at once (`tactic=set-own-record`) |

verify it from the supplier's own contract, per endpoint: a list by key and a search may differ at one supplier.

## .what else it rests on

| it rests on | else |
|---|---|
| a lease longer than the worst case of read plus step | a stalled call outlives its lease, the next call enters, and both steps land |
| one cache shared by every caller, across processes and hosts | a cache per process excludes only within that process |
| the converger as the only caller of the raw create | a path around the converger skips the lock |

each is an assumption to declare. the lock is short: it spans one read and one step, never a unit of work above them.

## .what it is, and is not

- it is an `exclusion`: it orders two calls. it is not `identity`: naught refuses a twin made by a path outside the lock, or after a lapsed lease
- it is operational, in the path, and welcome here on top of the structure: the unique key the read goes by, and the supplier's record. it never replaces them
- where a twin must be impossible, not merely excluded, a unique key enforces it: the supplier's, or one on a record of ours (`tactic=assign-exid` · `tactic=set-own-record`)
- the lock sits inside one converger, on our side. it never spans a release boundary (`rule.forbid.locks-across-release-boundaries`)

## .the failure it prevents

the lesson checkout and the board rental checkout make kai a customer in the same moment, with two descriptions. two requests, two idempotency keys, two customers.

## .relations

- `tactic=exclude-via-idempotency-key` — the repeat of one request; stacks with this
- `tactic=exclude-via-record-status` — the same facet, where the converger keeps a record
- `pattern=pessimistic-lock` (domain.transactions) — the move at the write
