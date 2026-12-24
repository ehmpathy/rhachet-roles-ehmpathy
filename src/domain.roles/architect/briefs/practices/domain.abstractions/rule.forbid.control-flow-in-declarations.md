# rule.forbid.control-flow-in-declarations

## .what

never let an instance of a declaration frame decide when, whether, or in what order its suppliables are used. the author declares what they want; the host owns the how.

## .why

- the value of a declaration is that the instance has no code for the constraints, so it cannot do them wrong. control flow in the instance gives that back
- an instance with control flow is no longer data: it cannot be printed, compared, listed, or checked before it runs
- the host can no longer improve the how for every instance at once: some of the how now lives in each

## .the smell

- a suppliable that takes a callback, and the callback calls other steps of the host
- a declared object built by a branch on what is true at run time
- an author who orders the entries of a list "so they run right"
- a field such as `runAfter`, `skipIf`, `retryTimes`, invented by one instance
- a declaration file with a loop over a call to a remote

## .the test

*could the instance be printed as data, with no loss?* yes → a declaration. *does the author decide when or in what order a suppliable is used?* yes → the constraints leaked into the instance.

## .the cure

1. find what the control flow was for
2. an order or a condition that every instance needs → the host owns it, as a constraint
3. one that varies, and is real → the frame declares a suppliable for it, as data: a named condition, a declared dependency
4. work that truly needs code → supply it as one contract in one suppliable, and say what it may do

## .what is not a break

- a suppliable that takes a contract (an `execute`, a cast), called by the host at a time the host picks
- plain code that builds the declared object from constants
- a declared dependency between instances, as data, that the host orders by

## .enforcement

- an instance of a declaration frame that decides when or in what order the host acts = **blocker**
- a callback suppliable with no bound on what it may do = **nitpick**

## .note

no found case is recorded beside this rule.

## .see also

- `catalog.of=tactic.abstraction.level=frame.verb=set.tactic=declaration` — the tactic, and its limit on callbacks
- `rule.forbid.hosts-that-branch-on-the-instance` — the leak in the other direction
- `rule.require.declarative-convergence` (domain.operations/convergence) — declare the end, let the operation converge
- `define.abstraction.level=_.example=positive.a-declaration-frame-that-admits-a-step` — a step admitted by the frame, not taken by an instance
