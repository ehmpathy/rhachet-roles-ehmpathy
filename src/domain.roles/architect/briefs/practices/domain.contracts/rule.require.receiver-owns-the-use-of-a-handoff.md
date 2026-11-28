# rule.require.receiver-owns-the-use-of-a-handoff

## .what

when one component hands a resource to another (money, budget, quota, credit, capacity, time,
stock), the giver sees only the handoff: what was handed, any revoke or expiry, and what came back.
the receiver alone tracks its use. consumed = handed − returned; the giver computes it from its own
facts.

## .the test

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

the lease instance: `rule.require.lessee-owns-the-use-of-a-lease`.

## .enforcement

- a giver field that moves while the handoff is live = **blocker**
- the receiver's use, price, or margin in a giver's contract or ledger = **blocker**

## .see also

`define.invariant.boundary.carries-commitments-only` · `rule.require.risk-bearer-owns-the-estimate` · `rule.require.lessee-owns-the-use-of-a-lease` (the lease case)

---

written by human + beaver 🦫
