# rule.require.native-terms-per-bounded-context

## .what

each bounded context names its domain objects in its own native words. no name in one context carries another context's word.

one surfer is a `Student` in the lessons context and an `Instructor` in the staff context. both names are right, each in its own context, since they are two entities: each has its own owner and its own lifecycle. neither name is a synonym of the other, and neither is rename debt.

## .two tiers of vocabulary

| tier | scope | examples |
|---|---|---|
| house grammar | every context, one word each | verbs `get set gen del as is`; articles `of by per in at since among except`; sense words `expected` / `detected`, `latest` |
| domain nouns | one bounded context | `Student` (lessons) · `Instructor` (staff) · `RentalBoard` (rentals) · `InsuredAsset` (insurance) |

the synonym rules bind each tier at its own scope:

- house grammar: one word across all contexts (`rule.forbid.mixed-synonym-families`)
- domain nouns: one word within a context (`rule.forbid.term.addition.synonym`). two contexts with two native names for two entities about one subject are never a synonym defect

## .the names at the boundary

`rule.forbid.redeclared-domain-objects-across-services` (domain.contracts/translation) owns the line between one entity declared twice and two entities about one subject. this rule owns only the names that follow from it:

- each entity takes its own context's word, in every name of that context: `getOneInstructorCertification`, never `getOneStudentCertification` in the staff context
- the join is named by both words, in one place: the context creates its entity from a ref (`genInstructor({ of: { student } })`) and finds it by that ref (`getOneInstructor({ by: { student } })`)
- no cast joins them: `asInstructor({ student })` is a blocker (`rule.forbid.casts-between-distinct-entities`, domain.contracts/translation)
- a cross-service contract speaks the callee's native words: the callee owns its contract
- prose that spans contexts names the context with the word: "the student (an `Instructor` in the staff context)"

## .the test

for each name: *which context owns this name? is each domain noun in it that context's native word?*

## .why

- a context's words are its domain experts' words (`def.domain-discovery`). a neighbor's words in their place impose a foreign vocabulary on a territory that already has names
- one global noun for all contexts forces renames of correct code to fit one context's taste
- the join in one place is auditable: a lookup by ref, inside the context. the other side's word smeared across names is a pidgin (`rule.forbid.pidgin-terms`)

## .examples

invented, at a surf school.

```
👎 staff context:    getOneStudentHireRefusal, setShiftsPaused({ of: { student } })
👎 a review:         "the staff context says Instructor; that is rename debt"

👍 staff context:    getOneInstructorHireRefusal, setShiftsPaused({ of: { instructor } })
👍 lessons context:  getOneLessonCredit({ of: { student } })
👍 the join:         getOneInstructor({ by: { student } }), in the staff context: a lookup by ref
```

## .enforcement

- a domain noun from another context inside a context's name = **blocker** (`rule.forbid.pidgin-terms`)
- a native domain noun called a synonym or rename debt, on the ground that another context has an entity about the same subject = **blocker**
- one context's entity cast into another's, where a ref and a lookup are owed = **blocker**

## .see also

- `rule.forbid.redeclared-domain-objects-across-services` (domain.contracts/translation) — the same entity, or an entity of its own
- `rule.forbid.casts-between-distinct-entities` (domain.contracts/translation)
- `rule.forbid.pidgin-terms`
- `rule.require.bounded-contexts` (mechanic)
- `rule.require.ubiqlang` (mechanic) — one word per concept, scoped to one bounded context
- `rule.forbid.term.addition.synonym` — scoped to one context
- `rule.forbid.mixed-synonym-families` — house grammar, all contexts
