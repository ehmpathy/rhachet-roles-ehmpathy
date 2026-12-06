# define.converger

## .what

a **converger** is the operation that makes a declared end true against a world that only takes steps: it compares the declared end with what is, and acts only on the difference.

> above it, every operation says "make this true". below it, the world only accepts "do this". the converger is the one that compares.

## .three jobs, one per layer

| layer | its job | example |
|---|---|---|
| above | **declare** the end | `genLessonReserved` calls `genSmsSent({ exid, to, text })` |
| the converger | **compare** the declared end with what is; act on the difference; record it | `genSmsSent` · `setIamRole` · `setCustomer` |
| below | **act** | `sdkSms.sendMessage` · `CreateRoleCommand` |

an operation above never reads the world to decide; it declares, and passes the end down. a call below never reads at all; it takes the step it is handed. only the converger compares.

## .what the compare needs

| it needs | so that | kept by |
|---|---|---|
| an identity | it knows which resource to compare | a unique key: the supplier's, or one in our own storage |
| a record | it has an actual to compare the declared end against, and the next compare sees the outcome | the supplier's record of the entity, or a record of ours with the supplier's ref |
| an exclusion | only one of two calls takes the step, while the record cannot yet show it | the supplier, by an idempotency key; or our storage, by a guarded status |

each facet is kept by the supplier or by us, and each cell is a tactic (`catalog.of=tactic.converger._`, with the terms unique key · exid · idempotency key · primary key · ref).

## .convergent vs converger

- **convergent** is a trait: a re-run reaches the same end, with no extra effect. every declarative operation is convergent
- **converger** is a role: the one operation that does the work of the compare. the operations above are convergent only because a converger beneath them is

## .the rules that lean on the term

- a step is taken only by a converger, in the same call that made the compare (`rule.forbid.imperative-escalations`)
- a raw sdk communicator is called only by its converger
- a converger keeps idempotency by structure — a unique key and a recorded outcome — and its router reads that outcome, never whether this call made the record (`rule.forbid.operational-idempotency`)

## .etymology

- **converge**, latin *convergere*: to incline together. the house pair `converge` / `escalate` names what a re-run does to an effect; the objective is "structural idempotency, via declarative convergence"
- precedent: cfengine's convergent operators (burgess), and "convergent actions" (couch & sun): an action that checks what is, and fixes only the difference

rejected: `edge` + `operation` (`edge` collides with edge case and edge compute, and names a place, not a job) · `translate` (the house word for shape conversion at a context boundary) · `reconcile` (the house word for the out-of-band sweep) · `transmuter` (a near twin of `transformer`) · `enact` (no precedent).

## .see also

- `catalog.of=tactic.converger._` — the tactics of a converger, by facet and enforcer
- `philosophy.convergers-sit-nearest-the-leaves` — why it sits where it does
- `define.structural-idempotency` — the objective a converger serves
- `define.operational.guard-vs-router` — the branches inside a converger
- `define.converger.vs=grains` — converger as an axis orthogonal to grain
- `define.converger.vs=adapter` — shape vs semantics; how the two stack
- `rule.prefer.converge-escalate` (mechanic) — the term pair
