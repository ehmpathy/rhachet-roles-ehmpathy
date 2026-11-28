# rule.forbid.classifications-without-a-discriminator

> **never offer a set of classes with no discriminator named.**

the forbid peer of `rule.require.classifications-name-their-discriminator`.

| ⛔ forbidden | ✅ instead |
|---|---|
| classes grouped by topic, with no discriminator named | name the question whose answer puts each item in one class |
| a class an item can share with another | redraw the cut until the answers are exclusive |
| an item that fits no class | add the class, or fix the question, until the set is exhaustive |
| two axes mixed in one set of classes | one discriminator per axis, each its own column or nest |

## .enforcement

- a set of classes with no named discriminator = **blocker**
- a set that fails exclusive or exhaustive = **blocker**
- two axes in one set = **blocker**

## .see also

- `rule.require.classifications-name-their-discriminator` — the require peer
- demo: `rule.require.classifications-name-their-discriminator.demo=five-classes-by-topic.md`

---

written by human + beaver 🦫
