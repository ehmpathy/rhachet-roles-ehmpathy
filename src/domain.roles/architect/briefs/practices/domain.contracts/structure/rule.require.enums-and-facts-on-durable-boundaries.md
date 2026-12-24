# rule.require.enums-and-facts-on-durable-boundaries

> depth 1 of 3, require twin of `rule.forbid.boolean-flags-on-durable-boundaries`.

## .what

what crosses a durable boundary (`catalog.of=contract-boundary._`, boundary) is one of three shapes, never a flag:

| shape | when | example |
|---|---|---|
| **the root fact** | a commitment decides the answer | the lease, the charge, the check |
| **a named status enum** | the subject has a lifecycle | `status: 'QUEUED' \| 'ACTIVE' \| 'PAUSED' \| 'CANCELLED'` |
| **a timestamp** | the answer is "did it happen, and when" | `verifiedAt`, `expiresAt` |

an enum with two values today is still an enum: a third value is an added member, never a change
to what the first two stood for.

## .the test

> **if a third value appeared tomorrow, would every stored record and every consumer still read
> true?** enum, fact, or timestamp → yes. boolean → no.

## .enforcement

- a durable boundary that carries a two-state answer in a shape other than an enum, fact, or timestamp = **blocker**
- an enum whose values are not each named for a domain state = **nitpick**

## .see also

- `rule.forbid.boolean-flags-on-durable-boundaries`
- `catalog.of=contract-boundary._` (boundary) — what a durable boundary is
- `rule.require.dimensions-walked-before-a-type-is-chosen` — depth 2
- `rule.require.root-facts-across-durable-boundaries` — depth 3
- `rule.require.precise-constructs` (domain.abstractions): a closed enum for a stable fact, at the type level; this rule binds the durable boundary
