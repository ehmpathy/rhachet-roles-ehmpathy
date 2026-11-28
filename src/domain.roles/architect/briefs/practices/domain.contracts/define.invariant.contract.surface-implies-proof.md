# define.invariant.contract.surface-implies-proof

## .what

every concept on a component's contract surface carries a written proof that its exposure is
unavoidable. a concept with no proof is not on the surface.

## .kind

**nurture.** code compiles and runs with any surface at all; no law of the machine stops an
export. we choose the constraint, and we tend it on every change, because the cost of a surface
lands later and lands on everyone. it is one of the invariants we nurture above almost all others.

## .invariant

```
concept ∈ component.contract  ⟹  ∃ proof(concept) :
    requirement(consumer) is fundamental
  ∧ requirement(consumer) is unmet without concept
  ∧ ¬∃ smaller fact that meets requirement(consumer)
```

contrapositive, the operative half:

```
¬∃ proof(concept)  ⟹  concept ∉ component.contract
```

⇒ **no proof, no exposure.**

## .scope

every grain: a function's parameters and return, a file's export, a subdomain's operations seen
from a peer subdomain, a service's endpoints, a product's promised facts. the invariant binds
hardest at the inter-repo grain, where a contract is a backcompat cost paid until its last caller
is gone.

## .why

- an exposed concept is an edge; an edge is a coordination cost for as long as it stands
- an unexposed concept can change with zero coordination
- the cost of an exposure is invisible when it opens and certain when it must close

## .the counter-argument

*"a richer contract is more useful; consumers will want more later."* later is when to open it,
with a proof in hand. a concept opened for a consumer that does not exist yet is a cost with no
payer.

## .what would overturn it

naught we foresee. a component with no secrets has no reason to be a component.

## .enforcement

- a concept on a contract surface with no written proof = **blocker**
- a proof that names convenience ("saves a hop", "already there", "about the surfer") = **blocker**

the third enforcement line, a proof whose "no smaller fact" half is absent, lives with the rule that
bans it: `rule.forbid.unproven-contract-surface`. this invariant is the home of the proof formula
above; `rule.require.hermetic-subdomains` and `rule.forbid.unproven-contract-surface` cite it.

## .see also

- `philosophy.composable-isolated-lowtrust-contract-components.[philosophy].md` — why this invariant matters
- `rule.require.hermetic-subdomains` · `rule.forbid.unproven-contract-surface` — the rules that enforce it
- `howto.audit-a-contract-surface` — how to check it
- `rule.require.narrow-contracts` · `rule.forbid.shallow-contracts` (domain.abstractions, upstream architect): expose only what you keep; this invariant adds the written proof

---

written by human + beaver 🦫
