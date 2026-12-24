# catalog.of=contract-namespace.kind=sdk

## .what

`Sdk*` = our client of a contract another party owns (`sdkStripe`). the object is theirs; we are a caller.

## .the constraints on `Sdk*`

| constraint | rule |
|---|---|
| their contract is an assumption; parse what it returns at the boundary | `rule.forbid.implicit-assumptions` (domain.constraints) |
| we declare our own shape of their object and cast theirs into it; their shape never travels inward | `rule.forbid.contract-types-borrowed-across-namespaces` |
| we may keep a mirror of their data, as a cache | `rule.forbid.mirrors-of-intra-org-resources` (domain.objects/owner), its extra-org half |
| a call that changes their resource is idempotent: a natural key or an idempotency key | `rule.require.idempotent-operations` (domain.operations) |
| it is the raw i/o boundary; it owns auth, connection, request and response, and no domain rule | `define.domain-operation-grains` (domain.operations) |

## .what sets `Sdk*` apart

it is the one prefix where a copy of the far side's object is allowed, and the one where we do not own the contract. their outage is not ours to fix at the source (`catalog.of=contract-boundary.kind=control`).

## .sdk is inbound only

`Sdk*` names one direction: another party's contract, consumed by us. a client we ship for the callers of our own `Api*` is outbound, so it is part of that `Api*` and never an `Sdk*` of ours (`catalog.of=contract-namespace._`, `.sdk is inbound, api is outbound`).

## .the test

*are we the caller, of a contract another party owns?* yes → `Sdk*`.

## .see also

- `catalog.of=contract-namespace._` — the four kinds, side by side
- `catalog.of=contract-boundary.kind=control` (domain.contracts/boundary) — intra-org vs extra-org
