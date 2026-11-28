# rule.require.classifications-name-their-discriminator

## .what

a set of classes (kinds, sources, levels, categories, the rows of a table) names its
**discriminator**: the question whose answer puts each item in exactly one class. then two checks:

- **exclusive:** no item answers into two classes
- **exhaustive:** every item answers into one class

a second axis gets its own discriminator and its own column or nest, never a row beside the first
axis's classes.

## .why

- **classes grouped by topic overlap.** with no question to settle an item, two classes share it and
  one class has none
- **a table that mixes two axes has rows no reader can compare.** each reader fills the gap with a
  guess of their own
- **the discriminator is the check.** a reviewer asks it of an item and reads the class off

## .the test

per set: what question puts each item in one class? name it. then take three items and answer it.
one item fits two classes, or none → the set fails. two axes in one list → split them.

## .example

surf school. 👎 lessons filed as "beginner, group, weekend, private": three axes in one list, so a
private weekend lesson fits two classes. 👍 one discriminator per axis, each its own column: "how
many surfers share the instructor?" (private · group), "what level is the surfer?" (beginner ·
open), "which days?" (weekday · weekend).

## .enforcement

- a set of classes with no named discriminator = **blocker**
- a set that fails exclusive or exhaustive = **blocker**
- two axes in one set = **blocker**

## .the check

no clean mechanical check. the review lane on new briefs grades it.

## .see also

- `rule.forbid.classifications-without-a-discriminator` — the forbid peer
- `howto.dimensional-decomposition` — the parent: orthogonal axes. this rule reaches into prose
  lists, catalogs, and tables, which its schema-shaped examples do not
- `rule.forbid.pairs-across-two-axes`
- `howto.itemize-constraints._` (architect) — the constraint inventory a classification feeds
- `im_an.obsessive_learner.for.domain.invariants` (learner) — the nature · nurture cut, one discriminator
- `rule.require.dimensional-decomposition` (architect) — the walk over several axes at once
- demo: `rule.require.classifications-name-their-discriminator.demo=five-classes-by-topic.md`

---

written by human + beaver 🦫
