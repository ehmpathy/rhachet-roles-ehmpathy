# rule.forbid.aggregate-fields-on-commitments

## .what

a total of other records (`charged`, `spent`, `drawn`, `used`, a count left, a balance) is never a
field of a commitment (a lease, a grant, a pack, an order), and never crosses a boundary as a fact
of that commitment.

the records cross, or the reader derives the total at read time. the commitment stays as it was
made.

## .why

- **a commitment is fixed when made.** a total on it makes it move, so the commitment no longer
  states what was agreed
- **a stored total is a second source of truth** beside the records it sums
  (`rule.forbid.split-source-of-truth`); the two drift
- **a total crossed as a commitment fact hides a derived view in a root fact**
  (`rule.forbid.root-facts-hidden-in-derived-views`)

## .scope

a commitment is a promise, not an entity conclusion. upstream's materialized totals
(`rule.require.materialized-entities`) apply to resource state, the conclusion of the facts about a
resource. a promise made once has no conclusion to materialize. a money total derived from records
follows `rule.require.double-entry-ledger`.

## .example

surf school. a lesson pack of ten is a commitment. 👎 the pack carries `lessonsUsed`, bumped at each
lesson. 👍 the pack stays ten lessons; each lesson is its own record that names the pack; the desk
derives the lessons left.

## .the test

> does any field of this commitment change when some other record is written?

yes → move it out.

## .enforcement

- a total of other records kept as a field of a commitment = **blocker**
- such a total crossed as a fact of the commitment = **blocker**

## .see also

- demo: `rule.forbid.aggregate-fields-on-commitments.demo=lease-field-moved-twice.md`
- `rule.require.materialized-entities` (upstream) — totals of resource state; the scope line above
- `rule.require.double-entry-ledger` (upstream) — a money total derived from records

---

written by human + beaver 🦫
