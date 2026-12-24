# define.deriver-and-officiator

## .what

a separation of concerns for a value one domain computes and another domain must make official:

| role | owns | example (a lesson price) |
|---|---|---|
| **deriver** | the computation, its inputs, its basis, and the computed value it tracks | svc-rates: the computed price of each lesson (instructor cost per lesson + margin) |
| **officiator** | the official value, stamped on its own domain object at the moment it officiates; the source of truth for every other reader | svc-lessons: the official price on the lesson (`SurfLesson.price`), stamped when the lesson opens |

two facts, two owners: when a lesson opens, the officiator asks the deriver for the price — the
source of truth, read when the fact is needed — and stamps it. it never recomputes it, and no one
pushes a value into it.

## .the two facts drift, by design

the computed value is **expected**: the deriver may revise it (it finds a week of mistakes, its
inputs land late). the official value is a **promise**: once stamped, the customer keeps it, and we
are obliged to honor it. a revision moves the computed value and every later stamp; it never moves
a stamp already made.

| | computed value (deriver) | official value (officiator) |
|---|---|---|
| nature | expected | a promise to the customer |
| mutable | yes — the deriver revises as it learns | no — honored as stamped |
| drift between the two for one object | expected, never a defect | — |

the immutability comes from the obligation, not from the computation. a reconcile that "repairs"
an official value toward a revised computed value breaks a promise.

## .not a mirror

the officiated value is the officiator's own fact, born when it officiates, so it is not a copy
of an intra-org fact (`rule.forbid.mirrors-of-intra-org-resources`). call it **officiated**, never
"cached": a cache, in this house, is a mirror of an extra-org resource (`.the term` in
`rule.forbid.mirrors-of-intra-org-resources`).

## .the invariants

- the officiator stamps once per domain object (a lesson opens with one official price) and never
  recomputes; a later computed value applies only to later objects
- no reconcile, drift alarm, or backfill rewrites an official value from a revised computed value
- the officiator reads the deriver at the moment it stamps; the deriver never writes into the
  officiator, and the officiator keeps no table of the deriver's values
- the read returns only the value, never its mechanics
  (`rule.forbid.internal-mechanics-in-cross-service-contracts`)
- a failed read throws and alarms; the officiator never keeps a prior value as a stand-in
  (`rule.forbid.workarounds-for-intra-org-outages`)
- a reader who needs the stamp reads the officiator; a reader who needs the current price asks
  the deriver

## .see also

- `catalog.of=contract-boundary.kind=control`
- `rule.require.domain-ownership-registry`: the registry lists the deriver's and the officiator's facts as two rows
- `rule.require.corrected-versions` (domain.events): a published fact is never edited in place to fix a wrong report

---

written by human + beaver 🦫
