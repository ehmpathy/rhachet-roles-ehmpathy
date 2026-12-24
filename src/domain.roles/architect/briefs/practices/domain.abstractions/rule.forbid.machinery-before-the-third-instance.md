# rule.forbid.machinery-before-the-third-instance

## .what

never build the machinery of a frame (a host, a generator, a library) for a pattern seen twice. the count decides what is owed:

| instances | what is owed |
|---|---|
| one | naught. write it plainly |
| two | **declare** the frame: its constraints and its suppliables, instantiated by convention, kept by a review rule |
| three | **build** its machinery, where it pays: a type, a host, a generator |

## .why

- two cases are thin evidence. a frame drawn from two is often redrawn on the third
- a declared frame is cheap to redraw: it shares constraints and suppliables, and no body. machinery is a shared body; every instance is tied to it, and a wrong one is found late (`rule.prefer.wet-over-dry`, mechanic)
- machinery is real work: a host to write, test, version, and keep. two instances seldom repay it
- the third instance is the test of the declared frame. it fits with no workaround → the frame is right, and worth machinery

## .the smell

- a new library, published, with two callers
- a generator with one template and two declared objects
- a host written beside the second instance, "so the next one is easy"
- machinery reshaped at once when the third instance arrives

## .the test

*did three real instances fit the declared frame, with no flag, before this machinery was built?* yes → it is due. no → declare, and wait.

## .the cure

1. set the machinery aside; keep the two instances as plain code
2. declare the frame from them (`rule.forbid.unframed-repeat-patterns`)
3. instantiate the third by convention. note where it strained
4. redraw the frame once, with three cases in hand; then build

## .what is not a break

- machinery that already exists, taken as given: a published library, a frame of our own tools. adoption is instantiation, at any count
- a type for a suppliable: it costs little, and is the earliest enforcement
- a spike, thrown away, to learn what the frame is

## .enforcement

- a host, generator, or library built for a pattern with fewer than three real instances = **blocker**
- a third instance added by hand while two others stand, with no frame declared = **blocker**, by `rule.forbid.unframed-repeat-patterns`

## .note

no found case is recorded beside this rule.

## .see also

- `philosophy.frame-driven-architecture` — the second instance is the cue to declare
- `rule.forbid.unframed-repeat-patterns` — what is owed at two
- `rule.forbid.speculative-suppliables` — the same patience, for one suppliable
- `catalog.of=tactic.abstraction.level=frame.verb=set.tactic=declaration`, `…tactic=generation` — the limit each names: a host and a generator are real work
