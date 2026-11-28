# rule.forbid.aggregate-fields-on-commitments.demo=lease-field-moved-twice

a demo of `rule.forbid.aggregate-fields-on-commitments`, cited also by
`rule.forbid.implicit-invariants (upstream, architect)`.

## .what happened

a surf shop sets aside a board for one surfer's week: a board lease, fixed when made. a blueprint
gave the lease a total that moved with each rental charge: first `drawn`, then `charged`, the sum of
rental charges settled against it. the lease read then crossed that total to the lessons service as
a root fact of the lease.

a review ruled that a lease is a fixed reservation of a board for one purpose, and does not vary per
charge. the cure: the lease stays fixed; each rental charge is its own record; the reader derives
what is left.

## .which clause each miss broke

1. a total of rental charges kept as a field of the lease → `.what`
2. that total crossed to the lessons service as a fact of the lease → `.what`, second clause
3. the second time, a rule and the lease term's reason file already forbade it, but the truths sat
   in a term file, a rule, and a design note, with no inventory a reviewer read against the
   blueprint → `rule.forbid.implicit-invariants (upstream, architect)`

the fix for miss 3: an invariant inventory, one case per invariant, that a reviewer reads against
every blueprint.

---

written by human + beaver 🦫
