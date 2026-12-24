# rule.forbid.ungated-lifecycle-moves

## .what

never leave a move of a lifecycle with no declared condition on it. every move names the step it leaves, the step it enters, and what must be true first. a move the frame does not declare cannot be made.

## .why

- a status that can be set to any value from any value is a field, not a lifecycle: the order is advice
- two callers that each move the same instance race, and the last write wins with no error (`rule.forbid.check-then-write`, domain.transactions)
- a fact that arrives late or twice moves the instance back, where a declared move would have refused it (`rule.forbid.order-dependent-consumers`, domain.events)
- a gate declared on the move is kept for every instance; a gate in one caller is skipped by the next (`rule.forbid.scattered-invariant-guards`, domain.constraints)

## .the smell

- `setStatus({ status })`: one operation, any target
- `record.status = fact.status`
- a stone passed with no guard run; a task moved to done with no result
- a list of statuses, and no list of moves
- a repair by hand that sets a status direct in storage

## .the test

*for each pair of steps: is the move between them declared, with its condition, or refused?* every pair → gated. "it depends on the caller" → ungated.

## .the cure

1. list the steps; then list the moves, each as from → to, with its condition
2. one operation per move, named for it: `setTaskAsQueued`, never `setTaskStatus`
3. each move is a guarded edge: storage accepts it only from the declared prior step, under an optimistic lock (`pattern=guarded-status-transitions`)
4. a move no entry declares is refused, loud
5. a repair is a declared move too, with its own condition

## .what is not a break

- a move whose condition is only "from this step": that is a declared gate
- an idempotent move, run twice, that converges and reports no error

## .enforcement

- a status written with no check of the step it leaves = **blocker**
- one operation that sets a lifecycle's status to any value = **blocker**
- a lifecycle with its steps declared and its moves not = **nitpick**

## .note

no found case is recorded beside this rule.

## .see also

- `catalog.of=tactic.abstraction.level=frame.verb=set.tactic=lifecycle` — a gate has a home, on the move
- `rule.forbid.self-moved-lifecycle-status` — who makes the move
- `pattern=guarded-status-transitions` (`catalog.of=pattern.event._`, domain.events) — the move at the write
- `rule.forbid.check-then-write` (domain.transactions)
