# rule.forbid.restated-claims-on-propagation.example=negative.entities-joined-by-ref-written-into-three-briefs

a found case. 2026-12-14, `ehmpathy/rhachet-roles-ehmpathy`, branch `beav/feat-lift-the-ahbode-architect-and-mechanic-mods`. pointer up: `rule.forbid.restated-claims-on-propagation`.

## .the claim that was settled

two services each have an entity about one subject in the world (`Student`, `Instructor`). they are two entities, related and distinct, joined by a ref. no cast turns one into the other.

its owners: `rule.forbid.redeclared-domain-objects-across-services` and `rule.require.native-terms-per-bounded-context`.

## .what it made wrong

three other briefs said that contexts "translate at the boundary". after the claim, that sentence was wrong in each.

## .what was written

each wrong sentence was replaced with the new claim:

| brief | its subject | the clause it gained |
|---|---|---|
| `define.contract-translation` | where a translation is owed | "a peer's own entity about the same subject, person or not (`Instructor`, beside `Student`) is no translation: it is a second entity, joined by a ref" |
| `define.converger.vs=adapter` | how an adapter relates to a converger | "between two services of ours there is none: two roles of one actor are two entities, joined by a ref" |
| `rule.require.ubiqlang` (mechanic), and its `.min` | one word per concept | "each names its own entities in its native terms, and joins them to a peer's by ref" |

## .the test, applied

*is this brief's subject the claim i am about to write?* no, three times. a brief on translation, a brief on convergers, and a brief on word choice each gained a sentence on how entities relate.

## .what it cost

- one claim in five briefs, on the day it was settled
- each repair was longer than the sentence it replaced
- the reader who caught it asked why a brief on translation speaks of refs at all

## .why the parent rule did not stop it

`rule.forbid.shoehorned-briefs` was known and agreed with. each edit was felt as a repair of a wrong sentence, never as the addition of a concept, so its test was not asked.
