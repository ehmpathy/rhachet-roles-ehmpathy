# howto.dimensional-decomposition.example=positive.axis-names-for-the-converger-walk

an example of `howto.dimensional-decomposition`: a term choice made by a walk. the candidates for one axis name, and its two values, are the columns; the tests are the lines. the name that passes every line is the term.

source: the tactics of a converger (`catalog.of=tactic.converger._`, domain.operations).

## .the axis to name

a converger takes its step on one system. its compare needs three facets, each an invariant: one resource per unique key (`identity`), a record that says what truly is (`record`), and only one of two calls takes the step (`exclusion`).

for each facet there are two cases. the system the step lands on already keeps the invariant true. or it does not, and the converger keeps it true itself, through a record of its own beside that system.

the axis is that split. it needs a name, and a word for each side.

## .the hard cell

one cell broke most candidates: a dao. its step lands on **our own database**. so the far side of the split is not outside our org, not outside our service, and not far away. a pair that names a place fails there.

## .the walk

| test | `home=upstream\|ours` | `keeper=internal\|external` | `supply=native\|bolton` | `enforcer=native\|bolton` | `enforcer=target\|converger` | `enforcer=supplier\|converger` |
|---|---|---|---|---|---|---|
| axis and values are one kind of word | no: a direction, and a possessive | yes | yes: how it is supplied | no: the axis asks who, the values answer how | yes: who, who | yes: who, who |
| the axis name is true at every facet | weak: home of what? | yes | yes | yes | yes | yes |
| the hard cell: the step lands on our own database | no: both sides are ours | no: the database is internal; and seen from the operation, every storage is external | yes | yes | yes | yes: a database supplies storage when asked |
| the pair is symmetric | no | yes | yes, with one slang word | same | no: 6 and 9 letters, two shapes | yes: 8 and 9 letters, both actors |
| no collision with the document's own terms | none | none | one: a tactic named `supply-exid` sat in the other column | none | one: the cluster's rules call the declared end "the target" | one, cured by a rename: `supply-exid` became `assign-exid` |
| it fits a house term | none | none | none | enforcement | enforcement | enforcement, and `supplier` |
| it says who answers when the invariant breaks | no | partly | no | no | yes | yes |

## .the verdict

`enforcer=supplier|converger`.

- **the axis** — each facet is an invariant, so the question is who enforces it. `keeper` read as a custodian; `home` and `supply` named no one
- **the values** — two actors of one call. `supplier` is the house word for a mechanism that supplies when asked (`rule.prefer.term-supplier`, mechanic), and it is true of a vendor, a cloud, and our own database alike
- **what stayed as a gloss** — `native` and `bolt-on` describe the two sides well in plain words. they stay in the definitions, and are not terms

## .what the walk caught, that taste did not

- **a place word needs a hard cell to fail.** `upstream|ours`, `internal|external`, and `remote|local` each read well against a vendor. only the dao cell showed that the axis is not about place
- **an axis name sets the kind of its values.** `enforcer` asks who; `native` answers how. each half was good, and the pair was not
- **a new name is tested against the terms beside it.** `supply` and `target` were both taken, a few lines away
- **a follow-on rename is part of the price.** the winner cost one: `supply-exid` → `assign-exid`. a candidate's collisions are counted with their cure, not struck from the table

## .the shape to reuse

1. say the axis in a sentence, with no name
2. find the hard cell: the case most unlike the one that came to mind first
3. list every candidate as a column: axis name and values together, never apart
4. run each test as a line; write the reason in the cell, never a bare yes
5. take the column with no "no". if none, the axis is not yet understood: say it again, and walk again

## .see also

- `howto.dimensional-decomposition` — the method, and the tests of a walk
- `rule.require.enumerate-before-you-name` (learner) — list every instance, then pick the word
- `rule.prefer.symmetric-term-pairs` (domain.language) — the symmetry test
- `catalog.of=tactic.converger._` (domain.operations) — the grid these names label
