# rule.forbid.two-lifecycles-in-one-entity

## .what

never keep two lifecycles in one entity. an entity has one lifecycle: one set of statuses, one set of moves. where one subject in the world goes through two that move apart, it is two entities, each with its own owner, joined by a ref.

```ts
// 👎 one entity, two lifecycles
interface Person {
  uuid: string;
  studentStatus: 'ENROLLED' | 'ACTIVE' | 'LAPSED' | null;
  instructorStatus: 'APPLIED' | 'VETTED' | 'CERTIFIED' | 'RETIRED' | null;
}

// 👍 two entities, one ref
interface Student { uuid: string; status: 'ENROLLED' | 'ACTIVE' | 'LAPSED' }
interface Instructor { uuid: string; status: 'APPLIED' | 'VETTED' | 'CERTIFIED' | 'RETIRED'; student: Ref<typeof Student> | null }
```

## .why

- **the cases multiply.** two statuses of three and four values make twelve combinations, plus the nulls. most were never meant, and no type forbids them (`rule.forbid.illegal-values-constructible`, domain.abstractions)
- **each rule must step around the other.** "a lapsed student cannot book" now needs "unless the instructor status is…". every invariant of one role names the other
- **two domains get one owner.** one service owns learners and staff alike, or two services write one record (`rule.forbid.multiple-writers-per-resource`, domain.events)
- **the nulls tell it.** a field that is null for most records is a second entity, kept inside the first (`rule.forbid.nullable-without-reason`, mechanic)

## .the smell

- two status fields on one entity
- a group of fields that are all null, or all set, together
- a name as wide as `Person`, `User`, `Account`, `Item`, with a flag or a `kind` per role
- a move that is legal only "if the other status is"
- `is$Role` booleans on an entity

## .the test

*can one of the two change status with no change to the other?* yes → two lifecycles; two entities. *would an expert name them with two words?* yes → the same answer, from the domain (`def.domain-discovery`).

## .the cure

1. name each lifecycle in the domain's own word: `Student`, `Instructor`
2. give each its own entity, with its own status, fields, and rules
3. join them by a ref, from the one that depends to the one it depends on, or from both to the common subject
4. give each to the service whose domain it is (`rule.require.domain-ownership-registry`, domain.objects/owner)

## .what is not a break

- one lifecycle with many statuses
- a status and a fact that the same owner moves together, in one transaction
- one entity of an actor's identity (`User`: a login, a name), beside the entities of its roles, each of which refs it

## .enforcement

- an entity with two status fields that move apart = **blocker**
- an entity with a group of fields null for every record outside one role = **blocker**
- a wide noun (`Person`, `Account`) with a `kind` field that selects which rules apply = **nitpick**

## .note

no found case is recorded beside this rule.

## .see also

- `rule.forbid.redeclared-domain-objects-across-services` (domain.contracts/translation) — the same entity, or an entity of its own
- `rule.forbid.casts-between-distinct-entities` (domain.contracts/translation) — the opposite miss: two entities joined by a cast
- `rule.forbid.illegal-values-constructible` (domain.abstractions)
- `howto.dimensional-decomposition` (domain.discovery) — forbidden cells are invariants
