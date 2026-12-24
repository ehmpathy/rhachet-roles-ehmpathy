# rule.require.receiver-owns-the-use-of-a-handoff

## .what

only commitments cross a boundary. what one party commits to another crosses: a grant, a return, a stamped price, a revoke. how a party uses what it got never crosses: its spend, its draws, its margin, its forecast, its cost basis.

so when one component hands a resource to another (money, budget, quota, credit, capacity, time, stock), the giver sees only the handoff: what was handed, any revoke or expiry, and what came back. the receiver alone tracks its use. consumed = handed − returned; the giver computes it from its own facts.

## .why

- each side can change how it works with no ripple across the line: the giver never learns the receiver's internals, so it cannot come to depend on them
- a report of use is the receiver's books in the giver's unit: it needs a translation, then an estimator, then a cache, each one more part to keep right
- a design drawn from what is already there (the fields that are present, the service that already keeps the ledger) drifts from the territory one consistent step at a time. the cure is to draw it again from what each party commits, and how the resource moves
- a call can carry any payload; we choose to carry commitments alone

## .the test

> for each field or call that crosses a component boundary: name the commitment it carries.

no commitment → it does not cross, whatever its direction or shape.

| ask | yes → |
|---|---|
| does a field on the giver's side move while the handoff is live (`used`, `spent`, `drawn`, a live balance)? | blocker: the giver carries the receiver's internals |
| does a call or event carry the receiver's use back to the giver? | blocker, however one-way the call runs |

## .examples

| handoff | giver sees | receiver owns |
|---|---|---|
| a finance team grants a squad a quarterly budget | the grant, a clawback, the unspent amount returned | each purchase, its vendors, its buffer |
| a platform grants a tenant a compute quota | the quota, a revoke, the release | what runs, its scheduler, its overcommit |
| a surf school leases 20 board-hours to its rental shack | the lease, an expiry, 6 hours handed back | each rental, its price, its margin |

the lease, in full:

- `rule.require.receiver-owns-the-use-of-a-handoff.example=positive.a-lease-of-board-hours-granted-and-returned.md`
- `rule.require.receiver-owns-the-use-of-a-handoff.example=negative.a-lessor-that-tracks-the-use-of-its-lease.md`

a report of use kept after its premise flipped: `rule.always.ask-whether-before-who.example=negative.a-use-report-kept-after-its-premise-flipped.md` (isolation).

## .enforcement

- a giver field that moves while the handoff is live = **blocker**
- the receiver's use, price, or margin in a giver's contract or ledger = **blocker**
- a field or call across a component boundary that carries no commitment = **blocker**

## .see also

- `rule.require.risk-bearer-owns-the-estimate` (domain.objects/owner) — the bearer of a gap owns its estimate and its guard
- `rule.require.sense-and-record-at-the-source` (domain.operations) — sense and record at the source, in its unit
- `rule.always.ask-whether-before-who` — existence before shape
- `philosophy.contracts-insulate-complexity.lesson=galvanic-isolation` (domain.contracts) — information crosses; each side keeps its own mechanics
- `rule.forbid.derived-views-across-durable-boundaries` (structure) — what form a crossed fact takes; this rule says which facts cross at all
- `rule.forbid.leaky-abstractions` (domain.abstractions) — an undeclared behavior a caller must know; this rule also bars a declared report of use
- `philosophy.composable-isolated-lowtrust-contract-components`
