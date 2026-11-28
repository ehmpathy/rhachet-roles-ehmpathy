# rule.require.membership-derived-from-the-commitment

## .what

membership in a program, a role, or a status ("is a member", "is enrolled", "is active") is
**derived** from the commitment that makes it true. never store it, never expose it as a flag,
never add a contract to carry it.

## .the test

> **what fact, if it changed, would change the membership?** that fact is the definition. read it.

## .the measured case

a worked example; the names are illustrative, the shape is the lesson.

the blueprint first exposed `getAllLessonParticipants`; the fix proposed `isEnrolled({ surfer })`
from the surfers service. the flag was a smell. the question is whether the surfer bought a pack and
set a portion aside for lessons; that is the definition, and it needs no other field or contract.

the design already carried the pack read (`getAllLessonPacksOfSurfer`, a planned op, not extant
code). the membership question needed zero new surface.

a surfer on pay-after terms is enrolled with no pack, so membership reads two ways: a live pack, or
terms that require none (the read answers `notRequired`).

## .the lessons

| lesson | what it says |
|---|---|
| **a role is a view, not a fact** | "enrolled" names what a surfer did: bought a pack, booked lessons from it. model the acts; derive the role |
| **the commitment is the definition** | money paid and allocated is the strongest fact there is; a flag beside it can only drift from it |
| **the best contract is one you already have** | before you add a contract, ask whether an extant one already carries the answer |
| **a flag needs a writer, a sync, and a sense** | each is a code path and a place to disagree with the truth; a derivation has none |
| **a word from the other side is a tell** | `isEnrolled` in the surfers service spoke the lessons service's noun: a sign the concept belonged elsewhere, or nowhere |

## .the alias is allowed — inside

`isEnrolled = getOneLessonPack() → not expired` is fine as a convenience alias inside one
domain operation. it may never be stored or sent (`rule.forbid.boolean-flags-on-durable-boundaries`).

## .enforcement

- a stored or exposed membership/role/status flag whose truth a commitment already decides = **blocker**
- a new contract added to carry a fact an extant contract already answers = **blocker**

## .see also

- `rule.require.model-facts-as-commitments` — the commitment decides owner and shape
- `rule.forbid.root-facts-hidden-in-derived-views` — the inverse defect
- `rule.forbid.mechanism-shaped-domain-objects` — no object invented for a branch to read
- `philosophy.composable-isolated-lowtrust-contract-components.[philosophy].md`

---

written by human + beaver 🦫
