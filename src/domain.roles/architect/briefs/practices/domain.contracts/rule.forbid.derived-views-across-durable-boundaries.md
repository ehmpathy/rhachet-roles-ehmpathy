# rule.forbid.derived-views-across-durable-boundaries

> depth 3 of 3 — the root. a boolean flag is one kind of derived view; this forbids the class.

## .what

a value computed from other facts — a flag, a score, a balance left, a role, a summary verdict —
never crosses a durable boundary in place of the facts it came from. derive at the moment of need,
inside the reader, for the reader's own context.

| derived view | the root facts it hides |
|---|---|
| `isEnrolled` | the lesson credit set aside, its draws, its expiry |
| `creditLeft` stored beside the ledger | the ledger records |
| `riskLevel: 'HIGH'` sent to a peer | the scores and thresholds, which differ per reader |

## .why — a derivation is a policy, and policies differ by reader

to derive is to apply a rule: "not expired", "above threshold", "net of draws". a durable boundary
is read by many contexts over years. each context has its own rule, or will. ship the derivation
and every reader inherits one reader's policy, frozen. ship the root fact and each reader applies
its own.

a stored derivation is also a second home for the truth: it drifts from the facts it summarizes the
moment one of them changes without a recompute.

## .the test

> **is this value computed from facts the system already keeps?** yes → send or store those facts,
> never the computation.

## .the allowance

a derivation kept inside one component, recomputed from the root (a memo keyed on the root, a local
alias), never leaves. `rule.forbid.root-facts-hidden-in-derived-views` covers the inverse, where the
root is lost and only the view remains.

## .enforcement

- a derived value stored or sent across a durable boundary where its root facts could cross = **blocker**
- a derived value stored beside its own root facts in the same store = **blocker** (a second home)

## .see also

- `rule.require.root-facts-across-durable-boundaries` — the require twin
- `define.invariant.boundary.carries-root-facts` — the invariant
- `rule.require.membership-derived-from-the-commitment`
- `rule.forbid.root-facts-hidden-in-derived-views`

---

written by human + beaver 🦫
