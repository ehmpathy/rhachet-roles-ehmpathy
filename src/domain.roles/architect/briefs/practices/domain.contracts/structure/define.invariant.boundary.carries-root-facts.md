# define.invariant.boundary.carries-root-facts

## .kind

**nurture.** a store or a contract will carry a boolean as happily as a fact. we choose the
constraint, because durable boundaries outlive every context that first read them.

## .invariant

```
crosses(value, durableBoundary)  ⟹  isRootFact(value)
isDerived(value)                 ⟹  scope(value) ⊆ one domain operation
```

contrapositive, the operative half: **if it was computed, it does not cross.**

a durable boundary = a persisted store, or a contract read by more than one context (an endpoint,
an sdk, a cross-subdomain export, a frontend ↔ backend shape).

## .scope

two values are no "derived" value under this invariant:

- **a pii concept.** where the root fact is pii, the owner's concept crosses and the raw fact never
  does: `consentRequired: 'PARENT'`, never the birth date (`rule.forbid.pii-egress`). privacy wins
- **the owner's materialization.** an entity the owner concludes from its own facts, committed with
  each fact and rebuildable from them (`rule.require.materialized-entities`), is the owner's record.
  it may ride in the owner's facts and feed a peer's read-only copy
  (`rule.require.one-writer-per-resource`)

## .the three depths

| depth | forbid | require |
|---|---|---|
| 1 · symptom — the flag | `rule.forbid.boolean-flags-on-durable-boundaries` | `rule.require.enums-and-facts-on-durable-boundaries` |
| 2 · cause — the unwalked dimension | `rule.forbid.binaries-before-the-dimension-is-walked` · `rule.forbid.dimensions-named-after-an-ordinal` | `rule.require.dimensions-walked-before-a-type-is-chosen` |
| 3 · root — the derived view | `rule.forbid.derived-views-across-durable-boundaries` | `rule.require.root-facts-across-durable-boundaries` |

each depth explains the one above it: a boolean appears because a dimension was not walked; a
dimension goes unwalked because the author shipped one reader's derivation instead of the fact.

## .why

- **there are rarely true binaries.** the third value arrives, and on a durable boundary it costs a
  migration plus a renegotiation with every reader
- **a derivation is a policy.** readers differ in policy; a shipped derivation imposes one reader's
  policy on all
- **a stored derivation is a second home.** it drifts from the facts it summarizes
- **minimum surface.** the root fact usually already crosses; the derived flag is extra surface
  (`philosophy.composable-isolated-lowtrust-contract-components`)

## .an example

`isEnrolled({ surfer }) → boolean` is proposed from svc-surfers. the root fact — the surfer's
credit, set aside for lessons — already crosses to svc-lessons. the flag is surface, a policy
("not expired"), and a flattened six-state dimension at once. it may live inside one operation;
it never crosses a boundary (`rule.forbid.boolean-flags-on-durable-boundaries`).

## .what would overturn it

a dimension with a proof that no third value can exist in the domain, read in exactly one context
forever. both halves are rare; the second is never knowable at design time.

## .see also

- `rule.require.membership-derived-from-the-commitment`
- `rule.forbid.root-facts-hidden-in-derived-views` — the inverse defect
- `define.invariant.contract.surface-implies-proof`
- `rule.forbid.pii-egress` (domain.privacy) · `rule.require.materialized-entities` (domain.events) — the two scope bounds

---

written by human + beaver 🦫
