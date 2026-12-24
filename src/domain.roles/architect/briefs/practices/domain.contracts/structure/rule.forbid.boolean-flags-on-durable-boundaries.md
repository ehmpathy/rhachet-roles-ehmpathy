# rule.forbid.boolean-flags-on-durable-boundaries

> depth 1 of 3 — the symptom. depth 2: `rule.forbid.binaries-before-the-dimension-is-walked`.
> depth 3: `rule.forbid.derived-views-across-durable-boundaries`. invariant:
> `rule.forbid.derived-views-across-durable-boundaries`.

## .what

a boolean flag (`is$Xyz`, `has$Xyz`, `should$Xyz`, `$xyzEnabled`) never crosses a **durable boundary** (`catalog.of=contract-boundary._`, boundary):

- **persistence** — a column, a field on a stored domain object, a cache key, an event payload
- **contract** — an endpoint, an sdk return, a cross-subdomain export, a frontend ↔ backend shape

frontend, backend, any repo: a boolean on a durable boundary is a defect.

`is$Xyz` lives in one place only: a **convenience alias** inside a domain operation, within a clear
boundary, derived on the spot from the facts that decide it.

```ts
// 👍 a local alias, derived, never stored, never sent
const isEnrolled = isLessonCreditLive({ credit: await getOneLessonCredit({ surfer, intendedFor: 'lessons' }) });

// 👎 persisted
class Student { isActive: boolean }

// 👎 contract
isEnrolled({ surfer }) → boolean
```

## .why — there are rarely true binaries

| the flag | the dimension it flattens |
|---|---|
| `isEnrolled` | no credit · credit live · credit drawn dry · credit expired · pay-as-you-go (`notRequired`) · paused by the stop |
| `isActive` | queued · active · paused · suspended · cancelled · churned |
| `isPaid` | unpaid · authorized · paid · partly refunded · refunded · disputed |
| `isVerified` | unchecked · awaited · verified · expired · revoked |

the third value always arrives. inside one function it costs one edit. across a durable boundary it
costs a migration of every stored record and a renegotiation with every consumer — each already
read `false` as "the other value", and now `false` means three facts at once.

## .what crosses in its place

| need | send / store |
|---|---|
| the fact the flag was derived from | the commitment itself — the credit, the charge, the check |
| a lifecycle | a `status` enum, every value named |
| a moment | a timestamp (`verifiedAt`, `expiresAt`), never a boolean beside it |

each consumer derives its own `is$Xyz` from those, at the moment of need, for its own context.

## .the test

> **is this boolean read outside the subdomain that computed it, or after the run that computed it: from persistence, a payload, or an export?**

yes → forbidden. send the fact; let each reader derive its own flag.

## .enforcement

- a boolean field on a persisted domain object, table, or event = **blocker**
- a boolean in an endpoint, sdk, or cross-subdomain contract (input or output) = **blocker**
- an `is$Xyz` / `has$Xyz` operation exported across a boundary = **blocker**
- an `is$Xyz` alias derived and used inside one domain operation = 👍 correct
- an `is*` pure transformer kept private to its subdomain = 👍 correct

## .see also

- `rule.require.enums-and-facts-on-durable-boundaries` — the require twin
- `rule.require.membership-derived-from-the-commitment`
- `philosophy.composable-isolated-lowtrust-contract-components.[philosophy].md`
