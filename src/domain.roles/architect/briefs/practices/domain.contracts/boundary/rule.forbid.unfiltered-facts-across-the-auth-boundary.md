# rule.forbid.unfiltered-facts-across-the-auth-boundary

## .what

never send a `Svc*` fact across the auth boundary whole. an `Api*` or `App*` contract carries only the objects and the fields its reader is authorized to see. the filter runs at the translation, once, before the fact leaves.

`SvcAppointments.LessonMutatedEvent` says all of what a lesson became, for peers inside. `ApiPartner.LessonMutatedEvent` carries only the lessons that partner referred, and only the fields that partner may read.

## .the two filters

| filter | the question | a break |
|---|---|---|
| by object | may this reader see this lesson at all? | a partner receives events for lessons another partner referred |
| by field | of a lesson it may see, which fields? | a partner receives the instructor's pay rate, or the surfer's consent record |

both are owed. a filter by object alone still leaks fields.

## .why

- **inside, the whole truth is safe; outside, it is a disclosure.** peers inside are ours, and read all of it. a reader across the boundary is an actor or a party, with grants
- **what crosses, ossifies.** a field a party once received is a field it builds on. each one sent with no need is a promise we never chose to make (`philosophy.contracts-insulate-complexity.purpose=evolvability`)
- **a filter in the reader is no filter.** "the app hides it" and "the partner ignores it" leave the data on the wire, for whoever keeps a stolen token
- **the alias rule gives the filter its home.** the outer namespace declares its own type (`rule.forbid.contract-types-borrowed-across-namespaces`); the cast into it is where fields are dropped. a borrowed `Svc*` type has no place to drop them

## .the smell

- an `Api*` or `App*` output typed by, or spread from, a `Svc*` object (`{ ...lesson }`)
- an outbound stream that forwards every event of the inner stream
- a response with a field no screen and no party contract names
- a filter by grant written in the client
- a new field on a `Svc*` object that shows up in an `Api*` response with no change to the `Api*` contract

## .the test

*add a field to the `Svc*` object. does it reach a reader across the boundary with no other change?* yes → the fact crosses unfiltered. *name the grant that lets this reader see this object.* no answer → the object filter is absent.

## .the cure

- declare the outer type with only the fields the reader may see
- cast inner → outer by a named transformer that picks fields by name, never by spread (`asApiPartnerLesson({ lesson })`)
- decide the object filter from the reader's grants, at the gateway or the consumer service that publishes outward (`isLessonReferredBy({ event, partner })`)
- personal data follows its own, stricter rule (`rule.forbid.pii-egress`)

## .enforcement

- a `Svc*` object or event sent across the auth boundary with no filter by object = **blocker**
- an outer type built by spread of an inner object, or a field sent that no grant covers = **blocker**
- a filter by grant that runs only in the reader = **blocker**
- an outer field that no reader uses = **nitpick**

## .note

no found case is recorded beside this rule.

## .see also

- `catalog.of=contract-namespace.kind=api` · `catalog.of=contract-namespace.kind=app` — the two kinds this binds
- `rule.forbid.contract-types-borrowed-across-namespaces` — the outer type the filter casts into
- `rule.forbid.internal-mechanics-in-cross-service-contracts` (domain.contracts/structure) — what must not cross between services
- `rule.forbid.event-streams-shaped-by-usecase` (domain.events) — the `Svc* → Api*` stream
- `rule.forbid.pii-egress` (domain.privacy)
