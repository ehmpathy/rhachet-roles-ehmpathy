# catalog.of=contract-namespace.kind=app

## .what

`App*` = an application we own, used by an actor, across the auth boundary. it owns intent: what the actor meant. it owns no domain object and no domain rule.

## .the constraints on `App*`

| constraint | rule |
|---|---|
| it declares its own type for each object that crosses, at least as an alias of the `Svc*` type (`AppCommon.Surfer = SvcSurfers.Surfer`), so the gateway has a frame to cast into the day the two part | `rule.forbid.contract-types-borrowed-across-namespaces` |
| it sends unambiguous intent | `rule.require.app-sends-unambiguous-intent` (domain.objects/owner/layer) |
| it reaches services only through the gateway, which does auth and orchestration and no more | `rule.require.gateway-is-auth-and-orchestration-exclusively` (domain.objects/owner/layer) |
| its inputs are untrusted on arrival: a token can be stolen, so an `App*` boundary is an auth boundary | `rule.forbid.unverified-inputs-past-the-auth-boundary` |
| it receives only the objects and fields its actor may see; the filter runs at the gateway, never in the app | `rule.forbid.unfiltered-facts-across-the-auth-boundary` |
| app code types what it sends and receives by `App*.$Dobj` alone: no `Svc*` import, no shape written by hand, no copy of the object | `rule.forbid.app-code-typed-outside-its-app-namespace` |
| it is never named `Api*`, though it crosses the wire | `rule.forbid.mislabeled-contract-namespaces` |

## .what the `App*` namespace buys

- a frame for the gateway to translate into, the day `Svc*` changes ahead of the released app
- the explicit list of what we externalize: each object and attribute in `App*` is sent out by choice; each one absent is retained inside (`philosophy.own-inside-translate-at-the-edge`)
- one declaration both ends compile against: `svcGateway` returns `App*.$Dobj`, the app reads `App*.$Dobj`

## .what `App*` is free of

- the slow pace of `Api*`: we ship both ends, so an `App*` contract may change with a release of the app
- a party's credentials and grants: auth is an actor's session
- a promise to foreign consumers: `App*` is for internal use, by implication. backcompat is owed to our app's supported versions alone (`philosophy.own-inside-translate-at-the-edge`)

## .the test

*is the far side our own application, on an actor's session?* yes → `App*`. another party's software → `Api*`.

## .see also

- `catalog.of=contract-namespace._` — the four kinds, side by side
- `catalog.of=contract-namespace.kind=api` — the other kind across the boundary
- `define.layer-ownership.app-gateway-svc` (domain.objects/owner/layer) — what the app owns
