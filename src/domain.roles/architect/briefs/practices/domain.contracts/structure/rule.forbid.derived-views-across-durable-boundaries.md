# rule.forbid.derived-views-across-durable-boundaries

> depth 3 of 3 — the root. a boolean flag is one kind of derived view; this forbids the class.

## .what

a value computed by a rule its publisher does not own — a flag, a score, a balance left, a role, a
summary verdict — never crosses a durable boundary in place of the facts it came from. derive at the
moment of need, inside the reader, for the reader's own context.

the axis is who owns the rule that computes the value. the owner of the rule may publish its
conclusion as its own fact, a named status (`.scope`). anyone else sends the root facts, and each
reader applies its own rule.

| derived view | the root facts it hides |
|---|---|
| `isEnrolled` | the lesson credit set aside, its draws, its expiry |
| `creditLeft` stored beside the ledger | the ledger records |
| `riskLevel: 'HIGH'` sent to a peer | the scores and thresholds, which differ per reader |

## .the formula

```
crosses(value, durableBoundary)  ⟹  isRootFact(value)
isRootFact(value)                ⟺  its owner recorded it  ∨  the owner of its rule concluded it
isDerived(value)                 ⟹  scope(value) ⊆ one domain operation
```

the operative half: **if anyone but the owner of its rule computed it, it does not cross.**

a durable boundary = persisted data, or a contract read by more than one context (`catalog.of=contract-boundary._`, boundary).

## .the three depths

| depth | forbid | require |
|---|---|---|
| 1 · symptom: the flag | `rule.forbid.boolean-flags-on-durable-boundaries` | `rule.require.enums-and-facts-on-durable-boundaries` |
| 2 · cause: the unwalked dimension | `rule.forbid.binaries-before-the-dimension-is-walked` · `rule.forbid.dimensions-named-after-an-ordinal` | `rule.require.dimensions-walked-before-a-type-is-chosen` |
| 3 · root: the derived view | this rule | `rule.require.root-facts-across-durable-boundaries` |

each depth explains the one above it: a boolean appears because a dimension was not walked; a dimension goes unwalked because the author shipped one reader's derivation in place of the fact.

## .why — a derivation is a policy, and policies differ by reader

there are rarely true binaries: the third value arrives, and on a durable boundary it costs a migration and a renegotiation with every reader. and the root fact usually crosses already, so the derived flag is extra surface (`rule.forbid.unproven-contract-surface`, isolation).

to derive is to apply a rule: "not expired", "above threshold", "net of draws". a durable boundary
is read by many contexts over years. each context has its own rule, or will. ship the derivation
and every reader inherits one reader's policy, frozen. ship the root fact and each reader applies
its own.

a stored derivation is also a second home for the truth: it drifts from the facts it summarizes the
moment one of them changes without a recompute.

## .the test

> **is this value computed from facts the system already keeps, and who owns the rule that computes
> it?** the publisher owns the rule → it crosses, as a named status. anyone else → send or store those facts,
> never the computation.

## .the allowance

a derivation kept inside one component, recomputed from the root (a memo keyed on the root, a local
alias), never leaves. `rule.forbid.root-facts-hidden-in-derived-views` covers the inverse, where the
root is lost and only the view remains.

## .scope

three values are no derived view under this rule:

- **the owner's conclusion.** the domain that owns a rule may publish that rule's conclusion as its
  own fact, a named status and never a boolean: `boardChange: 'OPEN' | 'CLOSED'`, never
  `canStillChangeBoard: true`, and never `{ lessonStartsAt, changeCutoffMinutes }`, which hands the
  rule to each reader. the conclusion is a root fact of that owner: no one else can conclude it
  without the owner's rule. this rule forbids a derivation of **another** owner's facts.
  test: *who owns the rule that computes this?* the publisher → it crosses, as a named status ·
  anyone else → send the root facts
- **pii.** where the root fact is pii (a birth date, an address), the raw fact never leaves its
  owner. the owner's derived concept crosses in its place: `consentRequired: 'PARENT'`, never the
  birth date (`rule.forbid.pii-egress`, `rule.require.pii-quarantine`). privacy outranks this rule
- **the owner's materialization.** an entity the owner concludes from its own facts (a lifecycle
  `status`, a balance), committed with each fact in one transaction and rebuildable from them, is
  the owner's record, not a second home (`rule.require.materialized-entities`). it may ride in the
  owner's facts, and a peer may keep the read-only, event-fed copy
  (`rule.require.one-writer-per-resource`). the root facts still cross beside it wherever a reader
  needs its own policy

## .enforcement

- a derived value stored or sent across a durable boundary where its root facts could cross = **blocker**
- a derived value stored beside its own root facts in the same storage, with no single write path that
  commits both and no rebuild from the facts = **blocker** (a second home)
- a raw pii root fact sent where the owner's concept would serve = **blocker** (`rule.forbid.pii-egress`)

## .an example

`isEnrolled({ surfer }) → boolean` is proposed from svc-surfers. the root fact, the surfer's credit
set aside for lessons, already crosses to svc-lessons. the flag is surface, a policy ("not
expired"), and a flattened six-value dimension at once. it may live inside one operation; it never
crosses a boundary (`rule.forbid.boolean-flags-on-durable-boundaries`).

## .what would overturn it

a dimension with a proof that no third value can exist in the domain, read in exactly one context
forever. both halves are rare; the second is never knowable at design time.

## .see also

- `rule.require.root-facts-across-durable-boundaries` — the require twin
- `rule.require.membership-derived-from-the-commitment`
- `rule.forbid.root-facts-hidden-in-derived-views`
- `rule.forbid.pii-egress` · `rule.require.pii-quarantine` (domain.privacy) — the pii exception
- `rule.require.materialized-entities` (domain.events) — the owner's materialization exception
