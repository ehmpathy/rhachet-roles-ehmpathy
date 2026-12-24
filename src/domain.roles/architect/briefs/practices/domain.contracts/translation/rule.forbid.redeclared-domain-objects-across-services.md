# rule.forbid.redeclared-domain-objects-across-services

## .what

never declare, inside one `Svc*` context, a domain object that another `Svc*` context owns: no alias, no copy of the class, no trimmed twin. `SvcSurfers.Surfer` is the one declaration of the surfer inside the auth boundary. a peer service that needs a surfer refers to it (`Ref<typeof SvcSurfers.Surfer>`) and reads it from `SvcSurfers`.

```ts
// 👎 a peer service declares its own surfer
export type Surfer = SvcSurfers.Surfer;                      // SvcLessons.Surfer
class Surfer extends DomainEntity<Surfer> { uuid; skill }    // SvcLessons.Surfer, trimmed

// 👍 the peer keeps a ref, and reads the owner
interface Lesson { surfer: Ref<typeof SvcSurfers.Surfer> }
const surfer = await context.svcSurfers.getOneSurfer({ by: { ref: lesson.surfer } });
```

## .why

- **an alias is a translation frame, and here there is naught to translate.** an alias earns its line across an external boundary, where a gateway casts between the two sides (`rule.forbid.contract-types-borrowed-across-namespaces`; the term: `catalog.of=contract-boundary._`, boundary). between two services of ours there is no such boundary: they release apart, but we can list and migrate every consumer, so the owner's type is the contract
- **a second declaration is a second owner.** an object declared in a service's `domain.objects/` reads as that service's own. the next author adds a field to it, persists it, and decides from it (`rule.forbid.mirrors-of-intra-org-resources`)
- **the copy drifts.** the owner adds a status; the twin does not know it. two services then disagree on what a surfer is, and no test crosses the gap
- **the registry stops true.** one concept, one owner (`rule.require.domain-ownership-registry`). a `Surfer` in two `Svc*` namespaces is two entries for one concept

## .the line

| the boundary between the two contexts | may the second declare its own type of the object? |
|---|---|
| external: `Svc* → App*`, `Svc* → Api*` | yes, and it must, at least as an alias. the gateway casts into it |
| none: `Svc* → Svc*` | no. the owner's declaration is the only one; a peer keeps a ref |
| extra-org: their contract → our `Sdk*` | yes. we declare our own shape and cast theirs at the boundary |

the test for an alias is the boundary, never the convenience.

## .the same entity, or an entity of its own

one subject in the world appears in many domains, and each domain's entity about it is an entity of its own: related, reffed, and distinct. a person is a `Student` in `SvcLessons`, an `Instructor` in `SvcStaff`, an `Advertiser` in `SvcAds`. the three share the subject; none is a copy, a view, or a translation of another. each has its own owner, its own name in its owner's words, and its own lifecycle: an advertiser is paused or closed with no change to the student.

the subject need not be a person. one surfboard is a `RentalBoard` in `SvcRentals` and an `InsuredAsset` in `SvcInsurance`: two entities, two lifecycles, one board.

related entities stay reachable through the ref. a student who applies to teach becomes an `Instructor`, a new entity that refs the `Student`. the school reads that instructor's own record as a learner from its owner, by the ref (`getOneStudent({ by: { ref: instructor.student } })`); the instructor entity never copies it.

| | the same entity, declared again | an entity of its own |
|---|---|---|
| its lifecycle | the owner's: it changes when the owner's does | its own: its statuses and moves are kept by this service |
| its rules | the owner's, repeated or trimmed | its own |
| its name | the owner's noun (`SvcLessons.Surfer`) | this service's native word (`Instructor`, `Advertiser`) |
| how it relates to the other | it is the other | it refs the other: `Instructor.student: Ref<typeof SvcLessons.Student>`, or both ref the common subject |
| how one is reached from the other | a cast, which is the defect | a lookup by the ref: `getOneInstructor({ by: { student } })` |
| verdict | forbidden: delete it, keep a ref | sound, and owed its native name (`rule.require.native-terms-per-bounded-context`, domain.language/terms) |

the test: *does this service keep a lifecycle of its own for it?* yes → an entity of its own; name it in this service's words, and ref the other. no → it is the owner's entity; keep a ref, and read the owner.

no cast joins the two. a student record does not become an instructor record: the staff service creates its own `Instructor`, with a ref to the student (`genInstructor({ student })`), and finds it by that ref from then on.

## .the smell

- a class or type in `SvcLessons` named for a concept `SvcSurfers` owns
- `export type X = SvcOther.X` in a service's own types
- a `domain.objects/` file in one service whose fields are a subset of a peer's object
- a cast `asSvcLessonsSurfer({ surfer })` between two services of ours

## .the test

*is there an external boundary between the owner and this declaration?* yes → an alias, or a declared type, with a cast at the gateway. no → delete the declaration; keep a ref.

## .what is not a second declaration

- a **ref** to the owner's object, kept as an attribute
- the owner's type, imported and named by its owner's namespace in an input or an output (`SvcSurfers.Surfer`)
- the peer's **own** concept about that object, under its own name and its own owner: `SvcLessons.LessonRoster` lists surfers by ref; it is not a surfer
- another **entity about the same subject**, person or not, with a lifecycle of its own: `SvcStaff.Instructor` refs a student; `SvcInsurance.InsuredAsset` refs a rental board. neither is the other (`.the same entity, or an entity of its own`)
- a read-only, event-fed copy of the fields a peer acts on, where one is allowed (`rule.forbid.mirrors-of-intra-org-resources`): it is persisted data fed by the owner's facts, typed by the owner's type, never a new domain object

## .the cure

1. delete the peer's declaration
2. keep `Ref<typeof SvcOwner.X>` where the peer must point at it
3. read the owner where the peer must know more (`rule.require.read-the-owner-at-decision-time`)
4. the peer needs a field the owner lacks → the field belongs to the owner, or it is a new concept of the peer's, under its own name

## .enforcement

- a domain object of one `Svc*` context declared again, as alias or copy, in another `Svc*` context = **blocker**
- a cast between two `Svc*` forms of one concept = **blocker**
- a peer concept named with the owner's noun alone (`SvcLessons.Surfer` for a roster entry) = **nitpick**
- an entity of a service's own, with its own lifecycle, called a copy or rename debt of a peer's = **blocker**, by `rule.require.native-terms-per-bounded-context`

## .note

no found case is recorded beside this rule. two invented cases demonstrate the boundary: `…example=positive.student-and-instructor-reffed-but-distinct` and `…example=negative.a-student-declared-again-to-vet-an-instructor`.

## .see also

- `rule.forbid.contract-types-borrowed-across-namespaces` — the opposite duty, across an external boundary
- `rule.forbid.casts-between-distinct-entities` — two entities are joined by a ref, never a cast
- `rule.forbid.two-lifecycles-in-one-entity` (domain.objects/shape) — two entities kept as one
- `rule.require.native-terms-per-bounded-context` (domain.language/terms) — an entity of a service's own is named in that service's words
- `rule.forbid.mirrors-of-intra-org-resources` (domain.objects/owner) — the same defect, in persisted data
- `rule.require.one-writer-per-fact` (domain.objects/owner) — one home per fact
- `catalog.of=contract-namespace._` — which contexts sit inside the auth boundary
