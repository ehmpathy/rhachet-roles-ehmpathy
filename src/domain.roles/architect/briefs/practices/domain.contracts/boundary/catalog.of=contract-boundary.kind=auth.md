# catalog.of=contract-boundary.kind=auth

## .what

the **auth boundary** = the line on a contract where a caller is not yet proven. one question sets the side: *is the caller already authenticated and authorized when the call arrives?*

| side | the answer | in our names |
|---|---|---|
| **inside** | yes: a gateway already proved the caller and checked its grant | `Svc*`, and every internal contract |
| **across** | no: the call arrives with claims, and each claim may be false | `App*`, `Api*` |

`Sdk*` has a side only for what arrives. our call out to another party has none: the auth is theirs to ask of us. what they send in under their contract (a webhook, a stream of their events) is across: its signature is checked on arrival, as any claim is.

## .where it sits

at a gateway: the one part that turns a call from across into calls inside.

- for requests: `svcGateway`, which turns an `App*` or `Api*` call into `Svc*` calls
- for an inbound stream of events: the consumer service that receives it

auth is paid once, there. each side of the gateway has one duty, and neither repeats the other's.

## .what it decides

| the matter | across | inside | the rule |
|---|---|---|---|
| inputs | untrusted on arrival: prove the caller, ignore its claims, check its grant, parse the shape | taken as proven | `rule.forbid.unverified-inputs-past-the-auth-boundary` |
| facts that leave | filtered by object and by field, for the one reader | whole | `rule.forbid.unfiltered-facts-across-the-auth-boundary` |
| the contract itself | carries the caller's credential | carries no token and no caller check | `rule.forbid.auth-concerns-in-svc-to-svc-contracts` (domain.objects/owner/layer) |
| the prefix | `App*` or `Api*` | `Svc*` | `rule.forbid.mislabeled-contract-namespaces` (translation) |

each rule named here owns its own line. this brief owns only the term and its two sides.

## .the test

*could this call arrive from anywhere but a peer that a gateway already cleared?*

- no → inside. it verifies no caller, and its contract carries no auth concern
- yes → across. put a gateway in front of it, and name it `App*` or `Api*`

## .what the auth boundary is not

- not the control boundary: that asks whether we own the far side (`catalog.of=contract-boundary.kind=control`). our own app is ours, and still across the auth boundary: a token can be stolen
- not the release boundary: that asks whether the two sides release together (`catalog.of=contract-boundary.kind=release`). two services of ours release apart, and both sit inside
- not a network line: a private network proves no caller. the side is set by whether a gateway cleared the call

`catalog.of=contract-boundary._` sets the three side by side.

## .why

- a check paid at every hop is a check each hop may do differently, or skip; paid once, it has one home to audit
- a contract that trusts its caller can stay small: no token, no claim, no check in its shape
- a fact filtered in the reader is a fact that already left; the filter must run before the line

## .see also

- `catalog.of=contract-boundary._` — the three boundaries a contract may cross
- `catalog.of=contract-boundary.kind=release` · `catalog.of=contract-boundary.kind=control` — the other two
- `rule.forbid.unverified-inputs-past-the-auth-boundary` · `rule.forbid.unfiltered-facts-across-the-auth-boundary` — the inward and the outward duty
- `catalog.of=contract-namespace._` (translation) — the prefixes that name each side
- `define.layer-ownership.app-gateway-svc` (domain.objects/owner/layer) — the gateway owns auth and orchestration
