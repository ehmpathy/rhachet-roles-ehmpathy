# tldr

## severity: blocker

a name is graded with its qualifier set and its callers, never alone. a name with a sanctioned
verb and grounded words can still name a misdrawn op; that defect lives between ops, and only a
look across them finds it.

---
---
---

# deets

## .the test, per name

1. **its set:** does it carry a qualifier? is its twin there, of the same shape?
   (`rule.require.symmetric-qualifier-sets`)
2. **its callers:** what does each caller do with its output? all pipe it on → a step
   (`rule.forbid.public-steps-of-a-fact`)
3. **its computation:** does another op compute the same value inline?
   (`rule.require.one-home-per-computation`)
4. only then its words: verb, grounded words, synonym family, overloaded terms

## .why

in the case that taught it (a blueprint route, 2026-11-01), every check read one name at a time:
a glossary check split names into words, the rename table had one entry per name, each review
lane graded one item per rule. each op passed alone. the three defects were relational, so none of
those checks could see them.

## .enforcement

- a name audit (a table, a lane, a self review) that grades words only = **blocker**
- tool: `rhx domain.operations.lint`, run beside the word check (`howto.check-names-against-the-glossary`)

## .see also

- `rule.always.audit-every-name-on-the-first-name-defect` — its audit starts at step 1
- `rule.always.check-the-shape-before-a-second-rename` — the move when a name names a misdrawn op

---

written by human + beaver 🦫
