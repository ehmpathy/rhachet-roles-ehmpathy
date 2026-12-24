# rule.forbid.casts-between-distinct-entities

## .what

never cast one entity into another entity. an `as*` cast turns one shape of a concept into another shape of the same concept. two entities with two lifecycles are two concepts: one is created with a ref to the other (`gen*`), and found by that ref (`getOne*`).

```ts
// 👎 a student, cast into an instructor
const instructor = asInstructor({ student });

// 👍 an instructor of its own, with a ref
const instructor = await genInstructor({ student: { uuid: student.uuid } }, context);
const found = await getOneInstructor({ by: { student } }, context);
```

## .why

- **a cast says "the same, in another shape".** a reader of `asInstructor({ student })` learns that an instructor is a student, reshaped. it is not: it has its own owner, rules, and lifecycle
- **a cast has no place for a lifecycle to start.** a new instructor starts at `APPLIED`, with naught of its own yet. a cast must invent those values, or copy the student's
- **a cast copies fields.** what it copies is the owner's data, now kept twice, and decided from in the second place (`rule.forbid.mirrors-of-intra-org-resources`, domain.objects/owner)
- **a cast is a transformer; an entity's birth is a write.** `gen*` is idempotent by the ref; a cast run twice gives two objects and no record of either

## .the smell

- `as$EntityA({ $entityB })` where both are entities with a status of their own
- a cast whose output has fields its input cannot supply, filled by constants
- a "translation layer" between two services of ours
- an entity built in memory from a peer's entity, then persisted

## .the test

*can the two change status apart?* yes → two entities; a ref, a `gen*`, and a lookup. no → one concept in two shapes; a cast is sound, at an external boundary (`define.contract-translation`).

## .what is not a break

- a cast across an external boundary: `SvcSurfers.Surfer → AppCommon.Surfer`, the same concept for another reader
- a cast of another party's object into our own shape of it, in an `Sdk*`
- a view or a draft cast from an entity, under its own name: `asSurferCardView({ surfer })`. a view has no lifecycle
- a `gen*` that reads the other entity to decide whether to create this one

## .enforcement

- an `as*` cast from one entity into another entity with a lifecycle of its own = **blocker**
- an entity created with fields copied from a peer's entity, where a ref is owed = **blocker**

## .note

no found case is recorded beside this rule. `rule.forbid.redeclared-domain-objects-across-services.example=positive.student-and-instructor-reffed-but-distinct` shows the sound form, invented.

## .see also

- `rule.forbid.redeclared-domain-objects-across-services` — the same entity declared again, against an entity of its own
- `rule.forbid.two-lifecycles-in-one-entity` (domain.objects/shape) — the opposite miss: two entities kept as one
- `rule.require.get-set-gen-verbs` (mechanic) — `as*` casts; `gen*` finds or creates
- `define.contract-translation` — where a cast is owed
