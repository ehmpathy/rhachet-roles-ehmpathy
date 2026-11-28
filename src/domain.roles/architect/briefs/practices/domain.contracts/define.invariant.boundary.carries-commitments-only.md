# define.invariant.boundary.carries-commitments-only

## .what

only commitments cross a boundary. what one party commits to another crosses: a grant, a return, a
stamped price, a revoke. how a party uses what it got never crosses: its spend, its draws, its
margin, its forecast, its cost basis.

## .kind

**nurture.** a call can carry any payload; we choose to carry commitments alone, so each side can
change how it works without a ripple across the line.

## .the root it guards

a design derived from the artifact's prior shape (a prior verdict, the fields that already exist,
the service that already keeps the ledger) drifts from the territory one consistent step at a
time. this invariant re-derives from the territory: what each party commits, and how the resource
actually moves.

## .the rules it indexes

| lesson | rule |
|---|---|
| a handoff hands over the books | `rule.require.receiver-owns-the-use-of-a-handoff` · lease case: `rule.require.lessee-owns-the-use-of-a-lease` |
| the bearer of a gap owns its estimate and its guard | `rule.require.risk-bearer-owns-the-estimate` |
| one fact, one scope; split before you home it | `rule.require.fact-home-matches-fact-scope` |
| sense and record at the source, in its unit | `rule.require.sense-and-record-at-the-source` |
| existence before shape | `rule.always.ask-whether-before-who` |
| a verdict binds one dimension | `rule.forbid.verdicts-applied-past-their-dimension` |
| a flipped premise re-derives its descendants | `rule.always.cure-the-premise-not-the-instance` |
| an example obeys every rule | no rule of its own: a reviewer grades each example against every rule beside it |

## .the test

> for each field or call that crosses a component boundary: name the commitment it carries.

no commitment → it does not cross, whatever its direction or shape.

## .an example

a surf school leases board-hours to the rental shack. a ledger that debits rentals translates the
shack's use into the school's unit, and a stop that reads rentals × price then needs an estimator
and a price cache. a design that later counts hours used still has the shack report its use to the
school. the right shape: the school sees the lease grant and the remainder handed back; the shack
keeps its use, its pad, and its margin. the shack's internals are none of the school's concern.
the demo of the kept report: `rule.always.ask-whether-before-who.demo=use-report-kept-after-its-premise-flipped.md`.

## .see also

- `define.invariant.boundary.carries-root-facts` — what form a crossed fact takes (no flags, no
  derived views); this invariant says which facts cross at all
- `philosophy.composable-isolated-lowtrust-contract-components`
- `rule.forbid.leaky-abstractions` (domain.abstractions): an undeclared behavior a caller must know; this invariant also bars a declared report of use

---

written by human + beaver 🦫
