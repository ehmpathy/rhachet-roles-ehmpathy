# philosophy.frame-driven-architecture

> work that fits no frame is suspect. a pattern seen twice, built two ways, is owed a frame, so the next instance is simple.

a **frame** is a pattern, declared as constraints and suppliables; each suppliable takes a shape (`define.abstraction.level=frame._`). this brief says when to reach for one, and why.

## .the stance

1. **start from the frames.** before a design, ask which extant frame the work is an instance of. most work is one
2. **no fit is a signal.** work that fits no frame is a misread of the work (it does fit, seen rightly), a break of a frame (it should fit, and was built around it), or a new pattern. each is worth a stop
3. **the second instance is the cue.** two aspects with a similar pattern and disjoint implementations: declare the frame then. the pattern is known from two real cases, and the cost of two designs has just begun
4. **the frame pays on the next instance.** the first two cases were designed. the third is instantiated: its suppliables supplied, fewer choices, less code, a simpler implementation, a review against a known pattern

## .why

- **a frame yields simpler shapes.** it gives an instance most of its decomposition: which shapes there are, what each is called, where each goes. the design left is what the instance supplies
- **cases add, they do not multiply.** a reader who knows one instance knows the outline of all. without a frame, each instance is read from zero
- **a frame is where the invariants go.** two disjoint implementations each keep the rules their author thought of. the frame keeps them once, for every instance, by construction
- **it bounds whoever builds next.** a robot handed a frame and its suppliables cannot wander; handed a blank page and two examples that disagree, it invents a third design
- **decisions are made once** (`philosophy.constraints-shrink-the-space`): a frame is a constraint on the space of designs
- **no fit finds defects early.** an operation no sanctioned verb names, an event that is not a version of its entity, a contract in no namespace: each misfit has pointed at a real design fault

## .two moves, two levels

| | on shapes | on a frame |
|---|---|---|
| the move | decomposition: cut one whole along its seams | instantiation: supply the suppliables of a known frame; an adapter is one form |
| when | every design | once a pattern is known from two instances |
| cost of a miss | a whole with tangled parts | each instance redesigned; each with its own defects |

an architect does both, in this order: find the frame, then decompose only what the frame leaves open.

## .a frame is not a shared body

`rule.prefer.wet-over-dry` (mechanic) warns against one operation extracted from two cases, with a switch per case. a frame is the other move: it constrains how the cases are written and shares no body between them (`define.abstraction.level=frame._`, `.what a frame is not`). the same test applies to both: a flag per instance means it is not yet the pattern.

## .how to frame

1. set the two instances side by side. list what is the same, and what differs
2. name the pattern in domain words. no name → not yet a frame; look again
3. declare the constraints: what is the same for every instance. a promise, an order, a place in the repo
4. declare the suppliables: what each instance must supply, and the kind of shape each takes
5. choose its instantiation: by convention, as an adapter, by declaration, by decoration, by generation, or by lifecycle (`catalog.of=tactic.abstraction._`)
6. choose its enforcement, at the earliest rung that fits, and its registration. a concern that must never be skipped is registered with a host
7. refit both instances. one that needs a flag to fit → the frame is wrong; redo step 1
8. record it where the next author meets it: a brief, a type, a lint

## .the bound

- a frame is discovered from real instances, never invented ahead of them (`def.domain-discovery`)
- one instance is not a pattern. the cue is the second
- the second instance is the cue to **declare**; the third, to **build**. at two, the frame is its constraints and suppliables, instantiated by convention and kept by a review rule. a host, a generator, or a library waits for a third instance that fits (`rule.forbid.machinery-before-the-third-instance`)
- a frame that no instance fits without a workaround is retired, not patched (`rule.forbid.frames-patched-past-their-fit`)

## .the counter-argument

two cases are thin evidence, and a frame cut too early binds the third case to a wrong pattern. true. the answer is in what a frame shares: constraints and suppliables, no body. a wrong frame is found the first time an instance will not fit, and is cheap to redraw; a wrong shared body is found late, with every caller tied to it.

## .see also

- `define.abstraction._` — shape, frame, and the two kinds of shape
- `define.abstraction.level=frame._` — the construct of a frame: three attributes (constraints, suppliables, instances) and three mechanisms (instantiation, enforcement, registration)
- `catalog.of=tactic.abstraction._` — the frame tactics: six manners of instantiation, two ways a frame is used
- `rule.forbid.unframed-repeat-patterns` — the rule a reviewer cites for when a frame is owed; the catalog lists the rest, by attribute, mechanism, and tactic
- `define.abstraction.level=_.example=positive.one-frame-many-adapters` — the stance, demonstrated
- `philosophy.constraints-shrink-the-space` (domain.constraints) — why a constraint pays
- `philosophy.domain-as-a-garden` — frames are what make the pieces recomposable
