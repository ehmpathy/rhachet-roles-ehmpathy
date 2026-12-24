# rule.require.root-facts-across-durable-boundaries

> depth 3 of 3, require twin of `rule.forbid.derived-views-across-durable-boundaries`.

## .what

what crosses a durable boundary is a **root fact**: a commitment, an observation, or an event the
owner recorded. every reader derives its own view from it, at the moment of need.

| 👍 crosses | derived by the reader |
|---|---|
| the lesson credit lease (amount, `expiresAt`), plus each draw record that cites it | `isEnrolled`, headroom, renew-now |
| the ledger records | the balance, the usage notice |
| `SurfLesson.expectedPrice`, `SurfLesson.detectedPrice` | the margin, the share |

two bounds, both from the forbid twin's `.scope`:

- the conclusion of a rule is a root fact of the owner of that rule. the owner publishes it as a named status (`boardChange: 'OPEN' | 'CLOSED'`); no reader could conclude it without the owner's rule
- a pii root fact never crosses raw; the owner's concept crosses in its place (`consentRequired: 'PARENT'`, never the birth date)

## .the test

> **who owns the rule that computed this value?** its publisher → a root fact, sent as a named
> status. anyone else → a derived view: **could a second reader, with a different policy, answer
> its own question from what crossed?** no → send what it was derived from.

## .enforcement

- a contract or store whose values cannot answer a second reader's differently-ruled question = **blocker**

## .see also

- `catalog.of=contract-boundary._` (boundary) — what a durable boundary is
- `rule.forbid.derived-views-across-durable-boundaries` — the forbid twin; its `.scope` says when an owner's conclusion is itself a root fact
- examples: `rule.require.root-facts-across-durable-boundaries.example=negative.card-details-copied-into-a-rental.md` · `rule.require.root-facts-across-durable-boundaries.example=positive.a-ref-to-the-payment-method.md`
- `rule.require.model-facts-as-commitments`