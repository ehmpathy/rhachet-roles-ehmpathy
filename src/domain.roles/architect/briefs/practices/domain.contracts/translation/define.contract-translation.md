# define.contract-translation

## .what

a **contract translation** = the one place where a fact leaves one contract namespace's terms and enters another's. it is owed at each external boundary (`catalog.of=contract-boundary._`, boundary), and only there.

`SvcSurfers.Surfer → AppCommon.Surfer` at `svcGateway` is a translation. so is `SvcAppointments.LessonMutatedEvent → ApiPartner.LessonMutatedEvent` at the consumer service that publishes outward.

## .where one is owed

| between | translation | why |
|---|---|---|
| `Svc* → Svc*` | none, and none allowed | one owner, one declaration; a peer keeps a ref (`rule.forbid.redeclared-domain-objects-across-services`) |
| `Svc* ↔ App*` | owed, at `svcGateway` | the app is released apart from the service, and reads across the auth boundary |
| `Svc* ↔ Api*` | owed, at the gateway or the outbound consumer service | foreign consumers, the longest promise |
| `App* ↔ Api*` | no cast between the two: each is cast from `Svc*`, at its own translator. where one reuses the other's type, it declares its own alias | two readers, two paces; neither is the other's source |
| theirs `→ Sdk*` | owed, at the sdk | their contract is an assumption; our terms stay ours |

the test for whether one is owed is the boundary: an auth boundary or a control boundary between the two sides (`catalog.of=contract-boundary._`, boundary). never convenience.

## .what a translation does

each is a named step, in one place, in this order:

| direction | step | what it does | rule |
|---|---|---|---|
| inward | verify | prove the caller, ignore its claims, check its grant | `rule.forbid.unverified-inputs-past-the-auth-boundary` |
| inward | parse | the raw input becomes the outer namespace's declared type, or is refused | `rule.forbid.unverified-inputs-past-the-auth-boundary` |
| inward | cast | outer type → inner type, by a named transformer | `rule.forbid.contract-types-borrowed-across-namespaces` |
| outward | filter by object | may this reader see this object at all? | `rule.forbid.unfiltered-facts-across-the-auth-boundary` |
| outward | cast | inner type → outer type, fields picked by name; this is the filter by field | `rule.forbid.unfiltered-facts-across-the-auth-boundary` |

a translation adds no information and makes no domain decision. it proves, drops, and renames (`rule.forbid.gateway-adds-information-beyond-auth`, `rule.forbid.gateway-builds-intent`).

## .the forms a cast takes

| form | when | cost |
|---|---|---|
| **alias** | the two types agree today | one line: `export type Surfer = SvcSurfers.Surfer`. the identity cast, written down |
| **declared type + cast** | the two have parted: a field withheld, a field renamed, an old shape kept for a released consumer | one type, one named transformer |
| **versioned cast** | the outer side keeps two shapes alive at once | one transformer per supported shape, each retired with its consumers |

an alias is a translation that is empty today. it is declared so the frame is there the day the two part.

## .who translates

| translator | translates |
|---|---|
| `svcGateway` | requests, `App*` and `Api* ↔ Svc*` |
| a consumer service | an inbound stream into `Svc*` calls; an inner stream into an outbound `Api*` stream |
| an sdk | another party's contract into our terms |

the translator is the only code that imports both namespaces.

## .streams

a stream is translated by the same steps, per event:

- **event → event** (`Svc*.LessonMutatedEvent → Api*.LessonMutatedEvent`): each event that passes the filter becomes one outbound event, cast by name. the event carries all the translation needs; arrival order does not matter
- **event → entity**: where the outer contract is an entity, the event is only the signal. the translator reads the entity from its owner, then casts (`catalog.of=contract-boundary.kind=control`)

## .what a translation is not

- not a mirror: it persists no copy of the inner object (`rule.forbid.mirrors-of-intra-org-resources`)
- not a second owner: it keeps no rule about the object
- not owed between two services of ours
## .see also

- `catalog.of=tactic.abstraction.level=frame.verb=set.tactic=adapter` (domain.abstractions) — how a translation differs from an adapter, in `.not a translation`
- `catalog.of=contract-namespace._` — the namespaces a translation sits between
- `philosophy.contracts-insulate-complexity.lesson=galvanic-isolation` (domain.contracts) — translate at the barrier; each side keeps its own ground
- `define.layer-ownership.app-gateway-svc` (domain.objects/owner/layer) — what the gateway owns
- `rule.forbid.event-streams-shaped-by-usecase` (domain.events) — the stream a translation reads
