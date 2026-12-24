# define.abstraction.level=shape._

a level of `define.abstraction._`. its peer: `define.abstraction.level=frame._`.

## .what

a **shape** = an abstraction of one concept: a name for what it means, over how it is carried out or built. `Lesson`, `IsoPrice`, `setLessonReservation`, `asStripeCustomer` are shapes.

every shape is one of two kinds:

- a **contract** — a behavior (`define.abstraction.level=shape.kind=contract`)
- a **construct** — a value (`define.abstraction.level=shape.kind=construct`)

## .the move it powers: decomposition

to decompose is to cut one whole into shapes along the domain's seams: which values there are, which behaviors act on them, which decision each one hides.

- the question: *which parts is this made of, and where are the seams?*
- found from: one domain, walked along its axes (`howto.dimensional-decomposition`)
- judged by: the shape tactics (`catalog.of=tactic.abstraction._`): `separate`, `gather`, `absorb`, `narrow`, `precise`

## .a shape vs a frame

| | shape | frame |
|---|---|---|
| names | one concept | a pattern many instances share |
| count | one per concept | one per pattern; many instances |
| a caller | calls it, or builds it | instantiates it: supplies its suppliables |
| has a kind | yes: contract or construct | no; its suppliables do |
| a new case | a new shape, designed | a new instance, supplied |

a shape may be supplied to a frame, and most are: `Surfer` is what one domain supplies to `DomainEntity`; `getOneSurfer` is what it supplies to the `get` prefix. the frame says that a suppliable exists and what it must be; the shape is what this one concept supplies there.

## .the test

*does the name stand for one concept of this domain?* yes → a shape. *does it stand for what many concepts have in common, with suppliables left for each to supply?* → a frame.

## .invariants of the term

- every shape is exactly one kind: a contract or a construct
- a shape hides at least one decision
- a shape has no suppliables. one that grows a flag or a type switch per caller is a frame not yet declared, or a wrong abstraction (`rule.prefer.wet-over-dry`, mechanic)

## .etymology

**shape** over *form* (too broad: a form is also a ui input), *unit* (says size, not sense), *part* (says only that a whole exists). a shape is what a concept looks like from outside: its outline, with the inside hidden.

the word has a second, looser use in older briefs: the fields of a type (`IsoPriceShape`, "the declared shape"). that use is a construct's form, one kind of shape; fix forward on contact, no sweep.

## .see also

- `define.abstraction._` — the root
- `define.abstraction.level=frame._` — the level above
- `define.abstraction.level=_.example=positive.one-concept-cut-into-shapes` — decomposition, demonstrated
