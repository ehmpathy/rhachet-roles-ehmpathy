# rule.forbid.breaks-past-a-release-boundary

## .what

never change a shape in a way that breaks what sits on the far side of its release boundary, before what its severity owes has been paid (`catalog.of=contract-boundary.kind=release`, boundary). the far side is a consumer (apart in place) or a record (apart in time).

| severity | what is owed before the break |
|---|---|
| the same release | naught: change both sides in one commit |
| our own service | list each consumer and each record; migrate each; then remove the old shape |
| our own app | serve and read the old shape until the oldest supported version is retired |
| another party | a major version, notice, and an overlap in which both shapes are served and read |

## .why

- a consumer we cannot release cannot be fixed by our commit. it fails in production, on its own schedule
- the higher the severity, the less we can see: a party's break reaches us as a complaint, long after the change
- a guarantee is a consumer's assumption. to break it is to break every invariant they built on it (`define.constraint.kind=guarantee`, domain.constraints)

## .the smell

- a field removed or renamed on an `App*` or `Api*` type, in the same change that stops its use
- a `Svc*` contract changed with no list of its consumers in the change
- an enum value added to an output that released consumers switch on
- "the app will be updated next week"
- a required input added to a published contract
- a field of a persisted domain object renamed or retyped, with no migration of the records already written
- an enum value removed while records still carry it

## .the test

*name each consumer and each kind of record on the far side, and what becomes of each on the day this ships.* all named, and all still work or still read → sound. one unnamed, or one that fails → a break past the boundary.

## .the cure

1. add, never alter: the new shape beside the old
2. migrate, by the severity's own means: a commit, a list of consumers, a retired version, a major version
3. remove the old shape only once the last consumer of it is gone
4. at an external boundary, keep the cast for each supported shape in the translator (`define.contract-translation`, translation)

## .what is not a break

- a change that adds an optional input, or a field a consumer may ignore
- a change behind an alias that leaves the outer type as it was
- a break within the same release, with every caller changed in the commit

## .enforcement

- a change that breaks a consumer or a persisted record across a release boundary, with what its severity owes unpaid = **blocker**
- a change to a `Svc*` contract with no list of its consumers = **blocker**
- an old shape removed with no evidence that its last consumer is gone = **blocker**

## .note

no found case is recorded beside this rule.

## .see also

- `define.backcompat` — the duty this rule protects
- `catalog.of=contract-boundary.kind=release` (boundary) — what each severity owes
- `rule.forbid.backcompat-ceremony-within-a-release` — the opposite miss
- `rule.forbid.contract-types-borrowed-across-namespaces` (translation) — the alias that gives a break its place to be absorbed
