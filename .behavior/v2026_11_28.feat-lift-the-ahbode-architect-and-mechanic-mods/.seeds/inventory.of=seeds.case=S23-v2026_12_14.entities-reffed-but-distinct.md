# S23: one subject, many entities: reffed but distinct

## .said
it's not the same domain object though, right? i.e., an advertiser is a different perspective on the same user. Advertiser in one, Provider in another, they point to the same userUuid (or better, advertiser points to provider), but they're different entities. advertiser may ref or peer provider. but they are different entities. an actor's role as an advertiser has a totally different lifecycle than their role as a surfer or provider

exactly, so let's clarify the boundary

and it could be inanimate too. e.g., you may want to get the education pedigree of a surfer who wants to become an instructor and was previously a student. student and instructor, related but different. reffed but distinct

let's create that example to demonstrate the boundary too

## .settled
- one subject in the world, a person or not, appears in many domains; each domain's entity of it is that domain's own
- two such entities are related, reffed, and distinct: one refs the other, each keeps its own lifecycle and its own native name
- this is not a redeclared domain object: the redeclare rule bars a second declaration of the same entity, never a second entity about the same subject
- the test: does this service keep a lifecycle of its own for it? yes → its own entity, with a ref to the other; no → keep a ref, read the owner
- no cast runs from one entity to the other

## .landed
| artifact | where |
|---|---|
| the boundary, in the redeclare rule | `src/domain.roles/architect/briefs/practices/domain.contracts/translation/rule.forbid.redeclared-domain-objects-across-services.md` |
| the positive example | `src/domain.roles/architect/briefs/practices/domain.contracts/translation/rule.forbid.redeclared-domain-objects-across-services.example=positive.student-and-instructor-reffed-but-distinct.md` |
| the negative example | `src/domain.roles/architect/briefs/practices/domain.contracts/translation/rule.forbid.redeclared-domain-objects-across-services.example=negative.a-student-declared-again-to-vet-an-instructor.md` |
| the forbid on a cast between them | `src/domain.roles/architect/briefs/practices/domain.contracts/translation/rule.forbid.casts-between-distinct-entities.md` |
| the forbid on two lifecycles in one entity | `src/domain.roles/architect/briefs/practices/domain.objects/shape/rule.forbid.two-lifecycles-in-one-entity.md` |
| two entities joined by a ref, in native terms | `src/domain.roles/architect/briefs/practices/domain.language/terms/rule.require.native-terms-per-bounded-context.md` |
