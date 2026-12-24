# rule.forbid.decorations-that-change-the-contract

## .what

never let a decoration change the contract of its subject. the subject's contract is the same in as out: the same inputs, the same output, the same errors. a decoration adds one concern from outside, and a caller cannot tell it is there except by that concern.

## .why

- a decoration can be added or removed with no edit to a caller only while the contract stands. that is what makes it a decoration
- decorations stack. each one that bends the contract makes the order of the stack a design of its own
- a wrapper that turns an error into a null is a failhide with a good name (`rule.forbid.failhide`, mechanic)
- the subject is read alone and trusted; what runs is the subject plus what bent it

## .the smell

- `withRetry(op)` returns `T | null` where `op` returns `T`
- a wrapper that catches every error and returns a default
- a wrapper that rewrites an input before the subject sees it
- a hook that edits the call it was asked to judge
- a caller that must know which decorations are on the subject

## .the test

*remove the decoration. does every caller still compile, and still handle each result and error it handled before?* yes → a decoration. no → it changed the contract.

## .the cure

1. list what the wrapper changes: inputs, output, errors
2. a change the callers need → it belongs in the subject's own contract; declare it there
3. a change to the errors → cast them inside the subject, or let them pass
4. what is left is the one concern; keep that alone in the decoration

## .what is not a break

- a decoration that refuses the call, loud, with its own declared error: a guard, a mutex that times out
- one that adds a context a caller may ignore: a log trail
- one that serves a prior result of the same contract: a cache

## .enforcement

- a decoration that changes the output type or the inputs of its subject = **blocker**
- a decoration that catches the subject's errors and returns a value in their place = **blocker**
- a decoration that carries two concerns = **nitpick**

## .note

no found case is recorded beside this rule.

## .see also

- `catalog.of=tactic.abstraction.level=frame.verb=set.tactic=decoration` — the frame
- `catalog.of=tactic.abstraction.level=shape.kind=contract.verb=set.tactic=decorate` — the move, seen on one contract
- `rule.forbid.complected-operations` — the concern woven in, where it should be added from outside
- `rule.require.hook-wrapper-pattern` (mechanic)
