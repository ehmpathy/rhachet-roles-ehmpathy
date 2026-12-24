# catalog.of=contract-namespace.kind=svc

## .what

`Svc*` = a service we own, inside the auth boundary. the source of truth for its domain: it owns its domain objects and the rules about them. `SvcSurfers.Surfer` is the surfer.

## .the constraints on `Svc*`

| constraint | rule |
|---|---|
| each domain object has one `Svc*` owner, and one declaration inside the boundary. a peer `Svc*` keeps a ref and reads the owner; it never aliases or copies the object | `rule.forbid.redeclared-domain-objects-across-services` |
| a peer keeps no persisted copy to decide from | `rule.forbid.mirrors-of-intra-org-resources` (domain.objects/owner) |
| a `Svc* → Svc*` contract carries no auth concern; the gateway paid it | `rule.forbid.auth-concerns-in-svc-to-svc-contracts` (domain.objects/owner/layer) |
| every path in from outside passes a gateway | `rule.forbid.mislabeled-contract-namespaces` |
| its contract admits no ambiguous intent | `rule.forbid.svc-contract-admits-ambiguous-intent` (domain.objects/owner/layer) |
| it publishes one `$EntityMutatedEvent` stream per entity, whole, for peers inside | `rule.forbid.event-streams-shaped-by-usecase` (domain.events) |
| its events never go over the wire to an external party; a filtered `Api*` form does | `rule.forbid.mislabeled-contract-namespaces` |

## .what `Svc*` is free of

- no alias duty toward a peer `Svc*`: the owner's type is the contract between them
- no filter per reader: peers inside read the whole truth
- no token, session, or grant in its inputs

## .the test

*is this the one place inside the boundary where this object is declared and its rules are kept?* yes → `Svc*`, and the owner. a second `Svc*` that declares it → a second owner; delete it.

## .see also

- `catalog.of=contract-namespace._` — the four kinds, side by side
- `rule.require.domain-ownership-registry` (domain.objects/owner) — which `Svc*` owns which concept
