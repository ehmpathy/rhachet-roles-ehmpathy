# rule.forbid.dimensions-named-after-an-ordinal

> depth 2 companion of `rule.forbid.binaries-before-the-dimension-is-walked`. indexed by
> `rule.forbid.derived-views-across-durable-boundaries`.

## .what

a dimension (an enum's key, a status field, a type name) never takes the name of one of its own
values. a key that is a value in noun form proves the dimension is not yet understood.

| 👎 named after a value | the tell |
|---|---|
| `finality: 'PROVISIONAL' \| 'FINAL'` | "finality" is FINAL as a noun |
| `activeness: 'ACTIVE' \| 'INACTIVE'` | the key is one pole |
| `paidStatus: 'PAID' \| 'UNPAID'` | the key names one value; the other is its negation |
| `verification: 'VERIFIED' \| 'UNVERIFIED'` | same |

## .why

- **it is a boolean in disguise.** `isFinal` renamed to `finality` with two values is still
  `isFinal`: one pole and its absence. the type changed; the grasp of the domain did not
- **it proves the dimension was never walked.** the author saw one value and its opposite, and
  named the axis after the value they cared about. what actually varies, and why, went unnamed
- **the values that matter are absent.** "not final" hides why: still reported, a data gap, a
  vendor adjustment. those are what a reader needs, and a pole-named axis has no room for them

## .the test

> **does the key read as one of its own values, or a value's negation, in another word form?**

yes → stop. walk the dimension (`rule.require.dimensions-walked-before-a-type-is-chosen`): what
varies, every value, where each comes from. the axis name falls out of the walk, and often the walk
shows a root fact (a date, a commitment) should cross instead of any enum.

## .the measured case

gads route, 2026-10-22. right after `rule.forbid.boolean-flags-on-durable-boundaries` was written,
`isFinal: boolean` on `getOneSpendForPeriod` was "fixed" to `finality: 'PROVISIONAL' | 'FINAL'`.
the wisher: "finality final is a clear term smell [...] that means we dont understand the dimension
well enough [...] if the dimension is named after one of its ordinals [...] forbid that."

## .enforcement

- an enum, status, or type whose key is one of its own values in another word form = **blocker**
- a boolean "fixed" into a two-value enum with no walk of the dimension = **blocker**

## .see also

- `rule.forbid.binaries-before-the-dimension-is-walked`
- `rule.require.dimensions-walked-before-a-type-is-chosen`
- `lesson.a-type-swap-is-not-a-dimension-walk`

---

written by human + beaver 🦫
