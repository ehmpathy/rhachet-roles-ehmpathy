# catalog.of=contract-namespace._

## .what

the prefix of a context's name says where its contracts travel, relative to the boundaries a contract may cross (`catalog.of=contract-boundary._`, boundary). a reader learns what a contract may assume from its first three letters.

- the **auth boundary**: is the caller already proven when the call arrives? inside, yes: a gateway did it. across, no (`catalog.of=contract-boundary.kind=auth`)
- the **control boundary**: do we own the far side? inside, yes. across, it is another party's (`catalog.of=contract-boundary.kind=control`)

the third, the release boundary, sets the pace of change and the length of the backcompat promise in the table further down (`catalog.of=contract-boundary.kind=release`).

| prefix | what it is | auth boundary | control boundary | what a reader may assume |
|---|---|---|---|---|
| `Svc*` | a service we own; the source of truth for its domain | inside | inside | peers inside consume it directly. its callers were already authenticated at the gateway, so its contracts carry no auth concern |
| `App*` | an application we own, used by an actor; it owns intent | across | inside: we ship both ends | every input is unverified on arrival: a token can be stolen. it changes at our pace |
| `Api*` | a contract we own, published for external parties | across | across: their software calls ours | every input is unverified on arrival. it carries only what each party is authorized to see, and changes at the pace of the slowest party |
| `Sdk*` | a client for a contract another party owns | not its axis | across: our software calls theirs | their contract is an assumption; parse what it returns |

the auth boundary sets `Svc*` apart from the rest. the control boundary sets `App*` apart from `Api*`, and `Api*` (outbound) apart from `Sdk*` (inbound).

`SvcAppointments.LessonMutatedEvent` is the source of truth, read inside. `ApiPartner.LessonMutatedEvent` is the filtered form that goes over the wire to external parties.

## .the entries

each prefix carries its own constraints. one entry per prefix lists them:

- `catalog.of=contract-namespace.kind=svc` — owns the domain objects; the only declaration inside the boundary
- `catalog.of=contract-namespace.kind=app` — owns intent; its own types, at least as aliases
- `catalog.of=contract-namespace.kind=api` — reserved for external parties; filtered, slow, each concept a promise
- `catalog.of=contract-namespace.kind=sdk` — our client of another party's contract; parse and cast at the boundary

## .which constraint binds which prefix

| constraint | `Svc*` | `App*` | `Api*` | `Sdk*` |
|---|---|---|---|---|
| owns the domain object and its rules | yes | no | no | no; the other party owns it |
| declares its own types | yes, as the owner; a peer `Svc*` never declares them again | yes, at least as an alias | yes, at least as an alias | yes, cast from theirs |
| carries auth concerns | never, `Svc* → Svc*` | yes: an actor's session | yes: a party's credentials and grants | yes: our credentials toward them |
| caller and input already verified on arrival | yes: at the gateway | no | no | no: their response is parsed |
| filtered per reader | no: the whole truth, for peers inside | by the actor | by the party's grants | n/a |
| pace of change | ours | ours, with a released app to keep up | the slowest: parties we do not release | theirs |
| may keep a copy of the far side's object | no: read the owner | no: read through the gateway | no | yes: a mirror, as a cache |
| can we list every consumer of the contract | yes: a search of our own repos | the code, yes; the released versions still in use, no | no: a party's code is out of our sight | n/a: we are the consumer |
| who the contract is intended for | peers inside | our own app alone; internal use, by implication | foreign consumers, explicitly | us |
| length of the backcompat promise | until each consumer we listed is migrated | until the oldest supported app version is retired; none owed to any other caller | the longest: open-ended, to consumers we invited and cannot see | theirs to keep toward us |

## .why

`philosophy.own-inside-translate-at-the-edge` carries the argument: why a second declaration is a defect inside and a duty at the edge, why the promise grows with the boundary, and why `App*` and `Api*` are two kinds though both cross it.

`Api` is reserved for contracts made for external parties. an `App*` contract is not named `Api*` because it also crosses the wire.

## .where the boundary is paid

a gateway converts `Api*` and `App*` calls into `Svc*` calls: `svc-gateway` for requests, a consumer service for an inbound event stream. it does the auth and verifies the inputs, once, at the boundary. inside, a `Svc*` contract trusts that this was done (`rule.forbid.auth-concerns-in-svc-to-svc-contracts`).

## .sdk is inbound, api is outbound

both sit across the control boundary. they name its two directions, and never trade places:

| prefix | direction | what it names |
|---|---|---|
| `Sdk*` | inbound | another party's contract, consumed by us: our client of it (`sdkStripe`) |
| `Api*` | outbound | our contract, published for other parties: all we ship for them, a client of it included |

a client we ship for the callers of our own `Api*` is part of that `Api*`. it is never an `Sdk*` of ours: to its consumer it is their `Sdk*`, named on their side.

## .see also

- `rule.forbid.mislabeled-contract-namespaces` — the rule a reviewer cites
- `rule.forbid.contract-types-borrowed-across-namespaces` — across an external boundary, each namespace declares its own types, at least as an alias
- `rule.forbid.redeclared-domain-objects-across-services` — inside the boundary, the owner's declaration is the only one
- `define.layer-ownership.app-gateway-svc` (domain.objects/owner/layer) — what each layer owns
- `catalog.of=contract-boundary._` (boundary) — the three boundaries: release, control, auth
- `rule.require.names-clustered-by-category-prefix` — the subject and category that follow this prefix
