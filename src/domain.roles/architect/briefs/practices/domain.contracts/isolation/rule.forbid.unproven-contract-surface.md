# rule.forbid.unproven-contract-surface

## .what

never expose a domain concept that is not provably unavoidable. no endpoint, field, export, or cross-subdomain import may sit on a component's surface without a proof of necessity. no proof, no exposure.

the forbid twin of `rule.require.hermetic-subdomains`: that rule says what each exposure owes; this one names what is banned when it is not paid.

## .the proof

```
concept ∈ component.contract  ⟹  ∃ proof(concept) :
    requirement(consumer) is fundamental
  ∧ requirement(consumer) is unmet without concept
  ∧ ¬∃ smaller fact that meets requirement(consumer)
```

the operative half is its contrapositive: a concept with no proof is not on the surface.

in words: *"without exactly this, the consumer cannot ___, and no smaller fact would do."*

## .the form of the proof

the question is asked at every grain: a parameter, a return, a file's export, a subdomain's operations, a service's endpoints, a product's promised facts. the form of the proof is set by the severity of the release boundary (`catalog.of=contract-boundary.kind=release`, domain.contracts/boundary):

| the far side | the proof |
|---|---|
| the same release: a parameter, a return, a file's export, a subdomain in the same repo | the code. the caller that needs it is there to read |
| our own service, deployed apart | the list of its callers, each with what it needs |
| our own app, or another party | written, with citations: the consumer, its requirement, and why no smaller fact would do |

the proof grows with the severity: the less we can see and migrate the consumers, the more the proof must stand on its own, on record.

## .why

- an exposed concept is an edge; an edge is a coordination cost for as long as it stands
- an unexposed concept can change with zero coordination
- the cost of an exposure is invisible when it opens and certain when it must close
- no law of the machine stops an export: code compiles and runs with any surface at all. so the constraint is one we choose, and tend on every change

## .the forbidden shapes

| 👎 forbidden | why |
|---|---|
| an endpoint "the consumer might want later" | a cost with no payer |
| a field added "since we already have it" | availability is not necessity |
| a record returned where one value serves | every extra field is an edge |
| a list returned where the owner's conclusion, a named status, serves | the consumer now depends on the list's shape |
| a fact exposed because "it is about the surfer" | subject is not proof |
| an export from a deep subdomain file, imported by a peer subdomain | an intra-repo leak, the seed of a cross-repo one |
| a contract opened to "save a hop" | a hop is cheap; a contract is permanent |

## .the test

> **can you say "without exactly this, the consumer cannot ___, and no smaller fact would do", in the form its severity owes?**

no → it is forbidden. close it, or never open it.

## .the counter-argument

*"a richer contract is more useful; consumers will want more later."* later is when to open it, with a proof in hand. a concept opened for a consumer that does not exist yet is a cost with no payer.

## .what would overturn it

naught we foresee. a component with no secrets has no reason to be a component.

## .enforcement

- a concept exposed to our own app or to another party with no written, cited proof = **blocker**
- a concept exposed to a peer service of ours with no caller listed that needs it = **blocker**
- a concept exposed within the same release with no caller in the code that needs it = **blocker**
- a proof that rests on convenience or subject ("saves a hop", "already there", "about the surfer") = **blocker**
- a richer shape where a smaller fact serves = **blocker**
- a proof whose "no smaller fact" half is absent = **blocker**

## .see also

- `rule.require.hermetic-subdomains` — the require twin
- `catalog.of=contract-boundary.kind=release` (domain.contracts/boundary) — the severities that set the proof's form
- `philosophy.composable-isolated-lowtrust-contract-components.[philosophy].md` — why it matters
- `howto.audit-a-contract-surface` — how to check it
- `philosophy.contracts-insulate-complexity.lesson=leakage` (domain.contracts) — what has no proof does not cross, so it cannot leak
- `philosophy.contracts-insulate-complexity.lesson=heatwear` (domain.contracts) — each addition owes a proof, which slows the wear
- `rule.forbid.consumer-shaped-contracts` — the in-leak
- `rule.forbid.internal-mechanics-in-cross-service-contracts` — the out-leak
- `catalog.of=example.contract-surface._.md` — every example, on the axes of the walk
- examples of this rule: `rule.forbid.unproven-contract-surface.example=negative.a-vendor-replica-exposed-to-peers.md` · `rule.forbid.unproven-contract-surface.example=positive.a-vendor-replica-kept-inside.md` · `rule.forbid.unproven-contract-surface.example=negative.a-parameter-that-names-the-mechanics.md` · `rule.forbid.unproven-contract-surface.example=positive.a-parameter-that-names-what-the-caller-wants.md`
- `rule.forbid.shallow-contracts` · `rule.require.narrow-contracts` (domain.abstractions): expose only what you keep; this rule adds the proof
