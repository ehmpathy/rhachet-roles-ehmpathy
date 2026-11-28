# rule.forbid.unproven-contract-surface

## .what

never expose a domain concept that is not provably unavoidable. no endpoint, field, export, or
cross-subdomain import may exist on a component's surface without a written proof of necessity.
the proof formula lives in `define.invariant.contract.surface-implies-proof`.

the forbid twin of `rule.require.hermetic-subdomains`: that rule says what each exposure owes;
this one names what is banned when it is not paid.

## .the forbidden shapes

| 👎 forbidden | why |
|---|---|
| an endpoint "the consumer might want later" | a cost with no payer |
| a field added "since we already have it" | availability is not necessity |
| a record returned where one value serves | every extra field is an edge |
| a list returned where a yes/no serves | the consumer now depends on the list's shape |
| a fact exposed because "it is about the surfer" | subject is not proof |
| an export from a deep subdomain file, imported by a peer subdomain | an intra-repo leak, the seed of a cross-repo one |
| a contract opened to "save a hop" | a hop is cheap; a contract is permanent |

## .the test

> **can you write "without exactly this, the consumer cannot ___, and no smaller fact would do"?**

no → it is forbidden. close it, or never open it.

## .enforcement

- a contract concept with no written proof = **blocker**
- a proof that rests on convenience or subject = **blocker**
- a richer shape where a smaller fact serves = **blocker**
- a proof whose "no smaller fact" half is absent = **blocker**

## .see also

- `rule.require.hermetic-subdomains` — the require twin
- `define.invariant.contract.surface-implies-proof` — the home of the proof formula
- `rule.forbid.consumer-shaped-contracts` — the in-leak
- `rule.forbid.internal-mechanics-in-cross-service-contracts` — the out-leak
- `inventory.of=demo.contract-surface._.md`
- `rule.forbid.shallow-contracts` · `rule.require.narrow-contracts` (domain.abstractions, upstream architect): a knob every caller must set, a raw payload; this rule asks a written proof for each concept

---

written by human + beaver 🦫
