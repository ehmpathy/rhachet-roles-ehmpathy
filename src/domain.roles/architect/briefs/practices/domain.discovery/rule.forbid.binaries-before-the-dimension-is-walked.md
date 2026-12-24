# rule.forbid.binaries-before-the-dimension-is-walked

> depth 2 of 3 — the cause beneath a boolean flag.

## .what

never choose a two-valued type until the dimension it answers has been walked: every value the
domain can have, enumerated, with its source. a boolean is a claim that the walk found exactly
two. that claim is almost always unwalked.

**dimension** = one axis of the domain: one question with a closed set of values (an enrollment's
lifecycle, a charge's settlement). `rule.require.dimensional-decomposition` walks the product of
several axes; this rule walks the one axis a type answers.

## .why the boolean gets written

a boolean answers **one caller's question** ("may this surfer join the lesson?") in that caller's
yes/no. the author sees one context, so sees two values. the dimension underneath (the enrollment's
lifecycle, the payment terms, the cutoff) was never walked, because the question did not ask for it.

`isEnrolled` was proposed this way: the consumer's question, typed as the producer's answer.
the walk finds six values: applied, waitlisted, confirmed, checked-in, completed, cancelled
(`rule.forbid.boolean-flags-on-durable-boundaries`).

## .the test

> **list every value this dimension can take in the domain. did you list exactly two, each with a
> reason no third can exist?**

no list → you have not walked it. a third value → not a boolean.

## .enforcement

- a boolean proposed for a domain dimension with no enumeration of its values = **blocker**
- a two-valued type chosen where the walk lists three or more = **blocker**
- a walk that lists two values with no reason a third cannot exist = **nitpick**

## .see also

- `rule.require.dimensions-walked-before-a-type-is-chosen` — the require twin, same grades
- `rule.require.dimensional-decomposition` (architect) — the walk over several dimensions at once
- `rule.require.cardinality-before-name` — the same walk, applied to names
- `howto.dimensional-decomposition` (architect) — how to walk it

---

written by human + beaver 🦫
