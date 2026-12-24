# rule.require.hermetic-subdomains

## .what

maximum hermetization. minimum contract surface.

a domain concept stays inside the subdomain that owns it. it leaves only when its exposure is
**provably unavoidable**: a consumer cannot meet a fundamental requirement without it, and no
smaller fact would serve. absent that proof, it stays in.

applies at every grain:

- intra-repo: `domain.operations/$subdomain/$subdomain/...` — a peer subdomain imports only what
  it provably needs
- inter-repo: a cross-service contract — **especially** here, since each one is a backcompat
  contract we pay for until every caller is gone

## .the test

for each concept in a contract (an endpoint, a field, an export), write its proof
(the formula lives in `rule.forbid.unproven-contract-surface`):

> "without exactly this, the consumer cannot ___, and no smaller fact would do."

| the proof | verdict |
|---|---|
| a fundamental requirement, and no smaller fact serves | expose it, as the smallest answer |
| a smaller fact would serve (the owner's conclusion, as a named status, in place of a list or of the rule's inputs) | expose the smaller fact; never as a boolean (`rule.forbid.derived-views-across-durable-boundaries`, `.scope`) |
| "it saves a hop", "it was already there", "the consumer might want it", "it is the surfer's fact" | 👎 stays in |
| no proof written | 👎 stays in |

the default is in. the burden of proof sits on the leak.

## .why

- every exposed concept is a contract the producer can no longer change alone
- every consumer that learns a concept starts to depend on its shape
- a hermetic subdomain can rewrite its whole internals with zero coordination
- a contract cut later costs a migration; a contract never opened costs naught

decompose by the secret each module keeps, and expose only what others cannot do without.

## .lift or expose

when a peer subdomain reaches into an owner's insides, two cures exist: lift the operation to the
common ancestor (`rule.forbid.misplaced-operations`), or have the owner expose one root operation.
the tie-breaker: lift an operation to a common ancestor only when two or more peers need it as a
proven domain operation. otherwise the owner exposes one root operation and its transformers stay
private. lift widens exposure; this rule narrows it.

## .enforcement

- a concept exposed across a subdomain or service with no written proof of necessity = **blocker**
- a contract that exposes a list, a structure, or inputs where a smaller fact would serve = **blocker**
- a concept exposed because "it is about X, so X's service shares it" = **blocker**

## .see also

- `philosophy.composable-isolated-lowtrust-contract-components.[philosophy].md`
- `rule.forbid.unproven-contract-surface` — the forbid twin, and the home of the proof formula
- `philosophy.contracts-insulate-complexity.lesson=thermal-bridge` (domain.contracts) — a deep import is a side path: one defeats a contract that is sound everywhere else
- `rule.forbid.internal-mechanics-in-cross-service-contracts` — the out-leak special case
- `rule.require.model-facts-as-commitments` — who owns a fact; this rule: whether anyone else may see it
- `rule.forbid.misplaced-operations` (repo.structure): lift to a common ancestor; the tie-breaker above says when
- `rule.require.hermetic-subdomains.example=negative.a-peer-imports-a-deep-transformer.md`
- `rule.require.hermetic-subdomains.example=positive.one-root-operation-per-subdomain.md`
