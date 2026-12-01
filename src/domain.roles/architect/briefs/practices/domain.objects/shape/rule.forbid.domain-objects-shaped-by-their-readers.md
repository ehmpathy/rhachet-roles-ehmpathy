# rule.forbid.domain-objects-shaped-by-their-readers

## .what

a domain object carries what its definition says it is, and no more. a reader's need never adds a
field, a flag, a total, a status, a copy, or an object to it. the reader meets its need by a
derivation over the facts the domain already records, or by a separate fact with its own home.

the definition decides the shape; the reader adapts to the shape.

## .the shapes it takes

| a reader needs | the shaped field (👎) | the domain's answer (👍) |
|---|---|---|
| a total of what happened | `used`, `spent`, `charged`, a count left, a balance on the commitment (`rule.forbid.aggregate-fields-on-commitments`) | the records of what happened, each one cites the commitment; the total derived at read |
| a state for a branch | a `paused`, `exited`, `awaited` flag or object (`rule.forbid.mechanism-shaped-domain-objects`) | a transformer over the facts that imply the state |
| a quick lookup | a copy of another object's field | a read of the owner at decision time |
| a query by some key | a denormalized field the definition never named | an index on the entity; a report over history reads an analytical copy, never a live read-side schema (`rule.forbid.cqrs`) |

the entity's own lifecycle `status`, implied by its facts and committed with each one, is part of
its definition, not a reader's field (`rule.require.materialized-entities`). the total "derived at
read" above is a transformer over the records the entity already has, never a replay of a fact
stream per read (`rule.forbid.replay-on-read`).

## .why

this is domain driven design, not reader driven design. the domain model distills the fundamental
truths of the domain, and use cases run on top of it. a field added for one use case
turns the model into a patchwork of past use cases, and every later use case pays for it.

- **the definition is the domain; the fields are a model of it.** a field the definition does not
  name is a field the domain does not have. it makes the model lie about the world
- **a reader's need is local and temporary;** the object is shared and durable. shape the object to
  one reader and every other reader inherits that reader's mechanics
- **a shaped field is a second source of truth** beside the facts it restates, and the two drift
  (`rule.require.one-writer-per-fact`)
- **the object the reader already reads is the cheapest place for a figure,** so this is the
  default failure under deadline. only the definition refuses it

## .the measured case

a worked example; the names are illustrative, the shape is the lesson.

the desk needed "how many lessons are left in the surfer's pack?". the design added `lessonsUsed`
to the pack, a total that grew with each lesson, and crossed it to the lessons service as a pack
fact. the pack's definition ("ten lessons, bought once"; its reason file: "the seller keeps no field
that moves while the pack is live") refused it, but no step read the definition against the
fields. a pack is a fixed promise and does not vary per lesson. the same defect had shipped once
before as `lessonsBooked`. the full story:
`rule.forbid.aggregate-fields-on-commitments.demo=lease-field-moved-twice`.

## .the test

per field and per object:

> would this exist if no reader needed to read it? does the definition name it?

no and no → it is shaped by a reader. remove it; derive the need.

## .enforcement

- a field or object whose only reason is a reader's need, absent from the definition = **blocker**
- such a field crossed to another service as a fact of the object = **blocker**

## .see also

- `rule.require.domain-objects-stated-in-the-deal` — the positive twin: state the definition first
- `rule.forbid.aggregate-fields-on-commitments` — the total-on-a-commitment case
- `rule.forbid.mechanism-shaped-domain-objects` — the flag-object case
- `rule.forbid.consumer-shaped-contracts` — the same failure at a contract
- `howto.itemize-constraints._` (domain.constraints) — the repo's `inventory.of=invariant._` lists the cases a shaped field breaks
- `rule.require.materialized-entities` · `rule.forbid.cqrs` (domain.events) — the entity every live read reads; no live read-side schema

---

written by human + beaver 🦫
