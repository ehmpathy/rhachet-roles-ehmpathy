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
4. only then its words: verb, glossary, synonym family, overloaded terms

## .why

every check this repo ran on 3.3.1 read one name at a time: `glossary.check` split names into
words, the F44 table had one row per name, each review lane graded one item per rule. each op
passed alone. the three defects were relational, so none of those checks could see them.

## .enforcement

- a name audit (a table, a lane, a self review) that grades words only = **blocker**
- tool: `rhx domain.operations.lint`, run beside `rhx glossary.check`

## .see also

- `rule.always.audit-every-name-on-the-first-name-defect` — its audit now starts at step 1
- upstream: `ehmpathy/rhachet-roles-ehmpathy#1238` (architect, layer 1)

---

written by human + beaver 🦫
