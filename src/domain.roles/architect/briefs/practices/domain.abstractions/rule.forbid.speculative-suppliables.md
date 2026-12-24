# rule.forbid.speculative-suppliables

## .what

never open a suppliable for a part that no real instance has varied. a part starts as a constraint. it becomes a suppliable on the first real instance that needs it to differ.

## .why

- every suppliable is a decision handed back to each author; a frame exists to take decisions away
- a suppliable is a promise the frame must keep for every value it admits. one opened ahead of need is kept, tested, and documented for no instance
- a part that every instance supplies the same way is a constraint written many times, free to drift
- a frame is discovered from real instances, never invented ahead of them (`def.domain-discovery`)

## .the smell

- a suppliable that every instance supplies with the same value
- a default that no instance overrides
- "in case we need", "for flexibility", "so it can be swapped later" as the reason
- an adapter frame with one adapter, and no second supplier in sight

## .the test

*name two real instances that supply this suppliable differently.* named → it earned its place. not named → it is a constraint.

## .the cure

1. close it: move the one value into the frame, as a constraint
2. remove it from each instance
3. reopen it on the day a real instance differs; the frame is cheap to redraw then, with the case in hand

## .what is not a break

- a suppliable that a test supplies with a fake: the fake is a second real instance (`rule.require.dependency-injection`, mechanic)
- a suppliable taken from an established frame we adopt as given

## .enforcement

- a new suppliable with no two real instances that supply it differently = **blocker**
- an extant suppliable that every instance supplies the same way = **nitpick**

## .note

no found case is recorded beside this rule.

## .see also

- `define.abstraction.level=frame._` — constraints and suppliables
- `rule.forbid.constraints-that-vary-by-instance` — the opposite miss
- `rule.forbid.machinery-before-the-third-instance` — the same patience, for the machinery of a frame
- `rule.prefer.wet-over-dry` (mechanic)
