# rule.forbid.event-streams-shaped-by-usecase

## .what

never declare an event stream (a topic, a queue, an event class with its own publish path) per lifecycle change or per consumer need. declare one stream per entity, `$EntityMutatedEvent`, that says what the entity became on every change. consumers filter it for the changes they care about.

the stream is infrastructure; what a consumer wants from it is a use case. keep the two apart.

## .why

- **use cases change faster than infrastructure.** a new reaction to a lesson is a new filter in one consumer. with a stream per change, it is a new event class, a new topic, a new publish path, and a release of the owner
- **the owner cannot know every reaction.** a stream cut by today's use cases (`LessonCanceledEvent` for refunds, `LessonRescheduledEvent` for the calendar) leaves out the change tomorrow's consumer needs
- **one stream keeps one order of record.** a consumer that needs two lifecycle changes of one entity reads two streams and must merge them; with one stream, the versions arrive on one key (`rule.forbid.order-dependent-consumers`)
- **a version is already the fact.** each mutated event carries the entity as of that change, with `occurredAt` and `observedAt`; it says what the entity became (`philosophy.entities-are-materialized-from-events`)

## .the smell

- an event class per status: `LessonBookedEvent`, `LessonCanceledEvent`, `LessonRescheduledEvent`, each with the lesson's fields and a timestamp
- an event added to the owner because one consumer asked for it
- a consumer that subscribes to three streams of one entity to rebuild what the entity is
- a topic or a queue named for a reaction (`lessons-to-refund`)

## .the test

*list the event's fields. are they the entity's fields plus its time points?* yes → it is a version; it belongs on the entity's mutated stream. *was the stream declared because of what one consumer does with it?* yes → that is a filter, and it belongs in the consumer.

## .the cure

```ts
// the owner publishes one stream
new LessonMutatedEvent({ lesson: { uuid, status, slot, referredBy }, occurredAt, observedAt });

// each consumer filters, in its own repo
if (!isLessonStatusChangedTo({ event, status: 'CANCELED' })) return; // payments
if (!isLessonReferredBy({ event, partner })) return;                 // partner feed
```

- `SvcAppointments.LessonMutatedEvent → ApiPartner.LessonMutatedEvent`, filtered by lesson and by field, is a translation of one stream to another: each event that passes becomes one outbound event, in any arrival order. the name stays; the publisher's context qualifies it. each context declares its own `LessonMutatedEvent`, with its own fields
  - `SvcAppointments.*` is the source of truth: every peer inside the org consumes it
  - `ApiPartner.*` goes over the wire to external parties, across the auth boundary: it carries only the lessons and fields each party is authorized to see. the `Api` head is the signal that the event crosses that boundary (`catalog.of=contract-boundary.kind=auth`, domain.contracts/boundary)
- a consumer whose destination is an entity treats the event as a signal and reads the owner (`catalog.of=contract-boundary.kind=control`, domain.contracts/boundary)

## .the exception

a dedicated stream earns its place only where the fact is not a version of the entity at all (`rule.prefer.versioned-entity-over-change-event`, `.when the event earns its place`):

- **its own evidence** — the fact cites what the entity does not carry (money that moved, with its amount and its processor ref: `PaymentRefundedEvent`)
- **an act with no change to the entity** — the deed matters though the entity ends as it began

rare, and each one recorded with its reason. "a consumer finds it easier" is never one.

## .enforcement

- an event stream per lifecycle change, where each event is the entity's fields plus time points = **blocker**
- a stream, topic, or queue declared for one consumer's reaction = **blocker**
- a dedicated stream with no recorded reason from the exception list = **nitpick**

## .note

no found case is recorded beside this rule. the examples in older briefs of this cluster (`LessonCanceledEvent`) predate it; fix forward on contact, no sweep.

## .see also

- `rule.require.domain-events` — the full detail on what an event is
- `rule.forbid.thin-notifications` — the mutated event still carries the fact whole
- `rule.require.latest-version-wins` — how a consumer applies versions out of order
- `rule.forbid.domain-objects-shaped-by-their-readers` (domain.objects/shape) — the same defect, in an object
- `philosophy.contracts-insulate-complexity.purpose=evolvability` (domain.contracts) — what crosses, ossifies
