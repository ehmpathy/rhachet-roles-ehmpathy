# define.abstraction.level=_.example=positive.one-concept-cut-into-shapes

a zoom-in of `define.abstraction._`: the shape level, demonstrated, and what the frames hand it. surf school, invented.

## .the case

a surfer reserves a spot in a lesson. design it.

## .decomposition: the whole, cut into shapes

walk the domain; each concept found becomes one shape, of one kind.

| shape | kind | the decision it hides |
|---|---|---|
| `Lesson` | construct | what a lesson is: its time, its instructor, its capacity |
| `LessonSpot` | construct | one surfer's place in one lesson; unique by lesson + surfer |
| `ConsentRequired` | construct | `'SELF' \| 'PARENT'`: the closed set of answers, with no birth date in sight |
| `genLessonSpot` | contract | how a spot is found or made, and that capacity is never passed |
| `getConsentRequired` | contract | how age becomes a consent rule |
| `isLessonFull` | contract | how capacity is counted |

six shapes: three constructs, three contracts. the seams are the domain's: each shape stands for one concept an instructor would recognize.

## .what the frames gave, before any seam was cut

none of these was designed from zero. each is supplied to a frame the repo already owns, as one of its suppliables:

| shape | the frame it is supplied to | the frame's constraints |
|---|---|---|
| `Lesson`, `LessonSpot` | `DomainEntity` | identity by a unique key; refs to other entities |
| `genLessonSpot` | `get` · `set` · `gen` · `del` | `gen` finds or makes, and a retry converges |
| `getConsentRequired`, `isLessonFull` | `get` · `is` verbs | never mutates; one answer |
| every contract | `(input, context)` | where data and dependencies enter |

the decomposition left to the architect is small, and all of it is domain: which concepts there are, which key is natural, which rule each contract keeps.

## .the same work with no frame in mind

an author who starts from a blank page must also decide: whether a spot is made by `create` or `book` or `add`, what a retry does, how a lesson is told from another, where the database handle comes from. four more decisions per shape, each one a place for two authors to differ, and none of them about surf lessons.

## .frame vs shape, in this case

| | here |
|---|---|
| the shapes | six, one per concept of this domain |
| the frames | three, none specific to this domain |
| the decomposition move | cut the reservation into those six along the domain's seams |
| the frame move | no adapter here, and no new frame: each shape is supplied to a frame that every other domain also instantiates |

## .see also

- `define.abstraction.level=shape._` — the term
- `define.abstraction.level=frame._` — the frames, by their constraints and suppliables
- `catalog.of=tactic.abstraction.level=frame.verb=use.tactic=instantiation` — to take a frame as given
- `howto.dimensional-decomposition` (domain.discovery) — how the seams are found
