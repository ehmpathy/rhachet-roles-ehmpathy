# rule.forbid.claims-fitted-to-the-case-that-prompted-them.example=negative.roles-of-one-actor-for-a-claim-about-any-subject

a found case. 2026-12-14, `ehmpathy/rhachet-roles-ehmpathy`, branch `beav/feat-lift-the-ahbode-architect-and-mechanic-mods`. pointer up: `rule.forbid.claims-fitted-to-the-case-that-prompted-them`.

## .the case that raised the claim

one person, known in one service as a provider and in another as an advertiser. the question: is the second a copy of the first, or an entity of its own?

## .the claim, as first written

> one actor plays many roles, and each role is an entity of its own.

written into `rule.forbid.redeclared-domain-objects-across-services`, with "another role of the same actor" as the allowed case, and into `rule.require.native-terms-per-bounded-context` as "two roles of one actor".

## .the test, applied

two more cases, on other axes:

| case | do "actor" and "role" fit? |
|---|---|
| a student who applies to teach: `Student`, then `Instructor` | yes |
| one surfboard: a `RentalBoard` in one service, an `InsuredAsset` in another | no. a board is no actor, and plays no role |

the argument never used "actor". it rests on a lifecycle of its own, and that test is the same for a board.

## .what it cost

- the reader had to say that the subject could be inanimate too
- the claim was reworded in four briefs, since the narrow form had already been written in each

## .the claim, reworded

> one subject in the world appears in many domains, and each domain's entity about it is an entity of its own: related, reffed, and distinct.

the provider and advertiser case is now one example under it; the surfboard is another.
