# rule.forbid.self-moved-lifecycle-status

## .what

never let an instance of a lifecycle frame move itself to its next step. the frame owns the steps, their order, and each move. an instance supplies the work of a step and reports its result; the frame reads the result and makes the move.

## .why

- an instance that writes its own status can skip a step, repeat one, or go back, and the frame's order is kept only by each author's care
- the gates of a move have one home, on the move. a move made by the instance passes no gate
- an instance that forgets its move is stuck in the step it was in, with no error
- "what happens after this step?" is answered by the frame for every instance, or by a search of each (`rule.forbid.choreographed-flows`, domain.events)

## .the smell

- `task.status = 'FULFILLED'` inside the work of a step
- a step's work that must "remember to" mark itself done
- an instance stuck in an attempted status, with its work complete
- a step that enqueues the next step by name
- a write to the status column from outside the frame's own operations

## .the test

*delete every write of status from the instance's work. does the lifecycle still advance?* yes → the frame owns the moves. no → the instance moves itself.

## .the cure

1. the work of a step returns a result: done, failed, or wait, with what the frame needs to know
2. the frame makes the move from that result, by a guarded edge (`rule.forbid.ungated-lifecycle-moves`)
3. one write path for status, inside the frame; no instance can reach it
4. where the frame comes from a library that leaves a move to the instance, wrap that move once, in our own host, never per instance

## .what is not a break

- an instance that asks for a move through the frame's own operation, which may refuse it
- a step's work that writes its own domain records, apart from the lifecycle's status

## .enforcement

- an instance of a lifecycle frame that writes its own status = **blocker**
- a step that starts the next step by name = **blocker**
- a lifecycle whose advance depends on each instance's care to report = **nitpick**

## .note

no found case is recorded beside this rule.

## .see also

- `catalog.of=tactic.abstraction.level=frame.verb=set.tactic=lifecycle` — the tactic, and the leak it names
- `rule.forbid.ungated-lifecycle-moves` — what each move carries
- `rule.forbid.choreographed-flows` (domain.events), `rule.forbid.sagas` (domain.transactions) — the order of a flow has one owner
- `rule.forbid.control-flow-in-declarations` — the same leak, in a declaration frame
