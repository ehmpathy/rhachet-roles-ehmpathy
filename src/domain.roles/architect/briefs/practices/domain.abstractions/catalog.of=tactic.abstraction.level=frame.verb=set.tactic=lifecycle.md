# catalog.of=tactic.abstraction.level=frame.verb=set.tactic=lifecycle

a member of `catalog.of=tactic.abstraction._`. level `frame`: the frame owns the steps and their order; an instance supplies the work of each step.

## .the move

make the lifecycle the frame's constraint: which statuses there are, which moves between them are allowed, and what must be true before each move. leave one suppliable per step for the work. the author writes what happens in a step, never what comes next.

```
1.vision.stone  →  5.1.execution.from_vision.stone  →  5.3.verification.stone
```

the stones of one route in this repo. a route sets its stones, their order, and the gate on each. a driver supplies the yield of each stone. no driver decides that verification may come before execution, or that a stone with an open review may pass.

## .the frame, by its construct

| attribute · mechanism | in a route | in an async task (`simple-async-tasks`) |
|---|---|---|
| constraints | the stones, their order, the gate on each | the statuses of `AsyncTaskStatus` (halted, scheduled, queued, attempted, fulfilled, failed, canceled) and the moves between them |
| suppliables | the yield of each stone | the task's own attributes; what `execute` does; a dao; a queue |
| instances | each behavior that walks the route | each declared task: `AsyncTaskEmitToRemote` |
| instantiation | by lifecycle: the host moves the behavior on, when a stone passes its guard | by lifecycle: the two lifecycle wrappers move the task on, around queue and execute |
| enforcement | structural, by abstraction: the host and its guards | structural, by abstraction: the wrappers. none for the move out of `attempted`, which is left to the author |
| registration | by convention: the stone files in the route's dir | none: the author wraps each task's queue and execute |

## .why

- **the order is decided once.** no instance can do the steps out of order, or skip one, since no instance has the code that moves it on
- **each step is small.** the author of a step thinks about that step; what came before is given, what comes after is not their concern
- **where an instance stands is a fact.** its status says which steps are done; a retry, a resume, and a report all read the same fact
- **a gate has a home.** what must be true before a move sits on the move, for every instance (`pattern=guarded-status-transitions`, domain.events)

## .lifecycle vs its peers

| | by lifecycle | by declaration | by decoration |
|---|---|---|---|
| an instance carries | the work of each step | data only | a subject, with one concern added |
| the frame's constraints | the steps and their order | what a host does with the data | the concern |
| the author decides when | never: the frame moves the instance on | never | at the call, for a wrapper |

a lifecycle frame is most often built from the others: its steps declared, its moves made by decoration, its suppliers as adapters. it earns its own member because none of those says what it is for: the order.

## .the failure it prevents

- each instance moves its own status: one marks itself done before the work, one never leaves `attempted`, one skips the gate
- the order lives in a chain of callers, so no one place says what comes next (`rule.forbid.choreographed-flows`, domain.events)

## .the test

*does the instance contain a line that moves it to its next step?* yes → a constraint leaked into the instance. *can you read every status and every allowed move in one place?* no → there is no lifecycle frame yet, only instances that agree for now.

## .the limit

`simple-async-tasks` shows the leak the test looks for: the author's `execute` must itself move the task out of `attempted` before it returns, and its readme warns that a task left there is read as a failure. the move belongs to the frame; the result of the work is all the step should report.

a lifecycle costs a status to keep and a host or wrapper to move it. two steps in one call need none: write an orchestrator.

## .relations

- `define.abstraction.level=frame._` — the construct of a frame; its instantiation, enforcement, and registration
- `pattern=async-task`, `pattern=guarded-status-transitions` (`catalog.of=pattern.event._`, domain.events) — the lifecycle as an event pattern
- `rule.forbid.choreographed-flows`, `rule.forbid.sagas` — one owner per outcome
- `tactic=declaration`, `tactic=decoration`, `tactic=adapter` — what a lifecycle frame is built from
- `tactic=convention`, `tactic=generation` — the other peers
- `tactic=composition` — how a lifecycle takes its dao and its queue
- `define.abstraction.level=_.example=positive.decoration-by-guard-on-a-route-stone` — the gate on one step
