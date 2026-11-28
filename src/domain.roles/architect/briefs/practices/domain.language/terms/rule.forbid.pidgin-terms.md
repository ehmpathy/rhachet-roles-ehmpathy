# tldr

## severity: blocker

a pidgin term is a name in one bounded context built from another context's words: a trade
language that neither side's experts speak. forbidden. each context speaks its own native words;
the translation lives in one transformer at the boundary.

---
---
---

# deets

## .the shapes

| shape | example | fix |
|---|---|---|
| a foreign noun inside a context's name | `getOneProviderEnableRefusal` in svc-ads-online-search | `getOneAdvertiserEnableRefusal` |
| a fused name of two contexts' nouns | `ProtoolsLeadgenGoogleAdsCreditLease` | name it in the owner context's words: the lease as svc-ads-online-search has it |
| a contract field in the caller's words | svc-jobs `setLeadPrice({ advertiser })` | the callee's native word: `({ of: { provider } })` |
| an invented third word to bridge two | `buyer` for provider + advertiser | each side's own word, plus the transformer |

## .the test

name the context that owns this name. list each noun in it. is each one that context's native
word, found in its own code or declared in its own term clusters? a noun found only in another
context = pidgin.

## .why

- a pidgin name reads native to neither side, so both sides decode it
- it hides the boundary: the reader cannot see where one context's model ends
- it spreads: one pidgin name invites its callers to adopt it, and soon a third vocabulary exists

## .enforcement

- a name in one context that carries another context's domain noun = **blocker**
- a fused name of two contexts' nouns = **blocker**
- an invented bridge word in place of each side's native word = **blocker**

## .citations

> "bounded contexts should use their native terms and translate at boundaries internally. but speak in native terms"
> "forbid pidgeon holled terms"

source: the wisher, 2026-10-22, gads route (F42)

## .see also

- `rule.require.native-terms-per-bounded-context`
- `def.domain-discovery` (architect): the domain expert's word is the ground truth
- `rule.require.bounded-contexts` (mechanic): where one context's vocabulary ends

---

written by human + beaver 🦫