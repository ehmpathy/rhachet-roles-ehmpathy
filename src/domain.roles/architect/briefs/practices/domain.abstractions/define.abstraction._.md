# define.abstraction._

the root of the abstraction terms: the generic, its two levels, the kinds of the lower level, and a zoom per term.

```
define.abstraction._.md                          # this root
define.abstraction.level=shape._.md              # one concept, named
define.abstraction.level=shape.kind=$kind.md     # contract · construct — the two kinds of shape
define.abstraction.level=frame._.md              # a pattern: constraints and suppliables
define.abstraction.level=_.example=*.md          # frame vs shape, demonstrated
```

## .what

an **abstraction** = a name for **what** a concept means, over a hidden **how**, so the caller reasons at the new level and need not look below (`philosophy.abstraction-creates-precision`).

```
abstraction
├─ shape   — one concept, named; hides its how
│  ├─ contract   — a behavior
│  └─ construct  — a value
└─ frame   — a pattern, named; hides the decisions made for every instance
   ├─ attributes
   │  ├─ constraints  — what the frame gives: the same for every instance
   │  ├─ suppliables  — what each instance must supply; each takes a shape
   │  └─ instances    — one per use of the pattern
   └─ mechanisms
      ├─ instantiation  — how an instance is made
      ├─ enforcement    — what refuses an instance that breaks the constraints
      └─ registration   — how an instance is found
```

## .two levels

| level | what the name stands for | what it hides | the move it powers | zoom |
|---|---|---|---|---|
| **shape** | one concept | how that concept is carried out or built | **decomposition**: one whole, cut into shapes along its seams | `define.abstraction.level=shape._` |
| **frame** | a pattern that many instances share | the design decisions already made for every instance: its constraints | **instantiation**: supply the suppliables, keep the constraints. many instances, one frame. an adapter is its best-known form | `define.abstraction.level=frame._` |

the two are levels, not rivals. a frame is its constraints and its suppliables, and each suppliable takes a shape. a frame has no kind of its own; its suppliables do.

**a frame yields simpler shapes.** it says which shapes an instance needs, what each is called, and where each goes. the only design left is what the instance supplies.

## .two kinds of shape

by what the name stands for:

| kind | stands for | the caller leans on | our main instance |
|---|---|---|---|
| **contract** | a behavior | what a call promises: its inputs, its result, its errors | a domain operation's signature (`define.abstraction.level=shape.kind=contract`) |
| **construct** | a value | what a value can be: its form, its legal values, its operations | a domain object, an iso type (`define.abstraction.level=shape.kind=construct`) |

the two kinds are **disjoint** — each shape stands for a behavior or a value, never both — and **exhaustive**: a name that stands for neither hides no how, and is no shape. they compose without overlap: a contract takes and returns constructs; a construct's operations are contracts of their own (`IsoPrice` is a construct; `priceSum` is a contract over it).

usage: *"is this a shape or a frame?"* · *"is this a contract or a construct?"* · *"which decision does this abstraction hide?"* · *"which frame is this an instance of?"* · *"the caller reached past the contract"*.

## .the tactics

how to make a shape, and how to use one, per kind; how an instance of a frame is made, and how a frame is used: `catalog.of=tactic.abstraction._`. when a frame is owed: `philosophy.frame-driven-architecture`.

## .evidence

### precedent

| precedent | the split it names | citation |
|---|---|---|
| sicp's first two chapters | "Building Abstractions with Procedures" · "Building Abstractions with Data" | abelson & sussman 1985 ✅ |
| liskov and guttag | procedural abstraction · data abstraction | liskov & guttag 1986 🟡 |

✅ = chapter titles read from the publisher's full text. 🟡 = the terms as recalled; the book's contents wait on a fetch.

the precedent for the two levels sits with each level's define.

## .rejected alternatives

| term | why rejected |
|---|---|
| module | the canon's word, but no unit in our code bears it: we keep operations, daos, communicators, domain objects |
| interface | collides with the typescript `interface` |
| component | overloaded with ui components |

## .invariants of the term

- every abstraction is exactly one level: a shape or a frame
- every shape is exactly one kind: a contract or a construct
- a frame has no kind; each of its suppliables takes a shape of one declared kind
- a frame's constraints are the same for every instance; an instance supplies its suppliables and adds none
- an abstraction hides at least one decision; one that hides naught is a pass-through, and adds no level

## .see also

- `philosophy.abstraction-creates-precision` — why an abstraction pays
- `define.abstraction.level=shape._` · `define.abstraction.level=frame._` — the two levels
- `define.abstraction.level=shape.kind=contract` · `define.abstraction.level=shape.kind=construct` — the two kinds of shape
- `catalog.of=tactic.abstraction._` — the tactics
- `philosophy.frame-driven-architecture` — start from the frames
- `define.constraint.grain=enforcement` — an abstraction as rung 2 of the ladder
