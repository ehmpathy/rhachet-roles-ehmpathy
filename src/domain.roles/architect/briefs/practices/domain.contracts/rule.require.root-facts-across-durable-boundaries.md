# rule.require.root-facts-across-durable-boundaries

> depth 3 of 3, require twin of `rule.forbid.derived-views-across-durable-boundaries`.

## .what

what crosses a durable boundary is a **root fact**: a commitment, an observation, or an event the
owner recorded. every reader derives its own view from it, at the moment of need.

| ✅ crosses | derived by the reader |
|---|---|
| the lesson credit lease (amount, `expiresAt`), plus each draw record that cites it | `isEnrolled`, headroom, renew-now |
| the ledger records | the balance, the usage notice |
| `SurfLesson.expectedPrice`, `SurfLesson.detectedPrice` | the margin, the share |

bound: a pii root fact never crosses raw; the owner's concept crosses in its place
(`consentRequired: 'PARENT'`, never the birth date). the exceptions sit in the forbid twin.

## .the test

> **could a second reader, with a different policy, answer its own question from what crossed?**
> yes → a root fact. no → a derived view; send what it was derived from.

## .enforcement

- a contract or store whose values cannot answer a second reader's differently-ruled question = **blocker**

## .see also

- `rule.forbid.derived-views-across-durable-boundaries`
- `define.invariant.boundary.carries-root-facts`
- `rule.require.model-facts-as-commitments`

---

written by human + beaver 🦫
