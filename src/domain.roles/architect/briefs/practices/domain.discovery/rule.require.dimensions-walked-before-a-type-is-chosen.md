# rule.require.dimensions-walked-before-a-type-is-chosen

> depth 2 of 3, require twin of `rule.forbid.binaries-before-the-dimension-is-walked`.

## .what

before a field, a status, or a contract answer gets a type, walk its dimension — the one axis of
the domain the type answers, a question with a closed set of values:

1. name the dimension (an enrollment's lifecycle, a charge's settlement, a rental's validity)
2. enumerate every value the territory has, each with where it comes from
3. name which contexts read it — more than one means it is shared, and the full set must cross
4. only then choose: root fact, enum, or timestamp

the walk belongs in the blueprint beside the contract surface it types
(`rule.forbid.unproven-contract-surface`).

## .the test

> **can you show the enumeration that chose this type?** no → the type is a guess.

## .enforcement

- a new persisted field or contract answer with no recorded value walk = **blocker**
- a two-valued type chosen where the walk lists three or more = **blocker**
- a walk that lists two values with no reason a third cannot exist = **nitpick**

## .see also

- `rule.forbid.binaries-before-the-dimension-is-walked` — the forbid twin, same grades
- `rule.require.dimensional-decomposition` (architect) — the walk over several dimensions at once
- `howto.dimensional-decomposition` (architect)

---

written by human + beaver 🦫
