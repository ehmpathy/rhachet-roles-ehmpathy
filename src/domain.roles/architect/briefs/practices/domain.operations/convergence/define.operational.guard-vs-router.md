# define.operational.guard-vs-router

## .what

two operational constructs: code in the path, run at runtime. both read as `if (…)`, and they do opposite jobs.

| | `operational.guard` | `operational.router` |
|---|---|---|
| purpose | prevents an accident | logistical control |
| the case it meets | one that should never occur | one the domain intends |
| on a hit | refuses, and fails loud (`ConstraintError`, `MalfunctionError`) | sends the flow down a path |
| what a hit says | a defect sits upstream; fix the structure | naught is wrong |
| delete it | intended paths behave the same | intended paths change |
| on the enforcement ladder | the runtime rung of a constraint | not an enforcement; it is domain logic |

both contrast with a **structural** construct (a type, a unique key, a versioned write, a declared end), which leaves no path to the break at all (`define.constraint.grain=enforcement`).

## .the test

> **is the case this `if` meets an accident, or one the domain intends?**

- an accident → a guard. it must throw
- intended → a router. it must pick a path, never throw

## .the three misuses

| misuse | shape | why it harms |
|---|---|---|
| a router in a guard's place | `if (lessonFound) return` on a repeat that should never arrive | the accident becomes a normal path, unseen (`rule.forbid.failhide`) |
| a guard in a router's place | a throw on a case the domain intends, caught by the caller to pick a path | an error class as flow control; the caller cannot tell a defect from a branch |
| a router in the structure's place | "already done?" checked in code, then a skip | operational idempotency: the next path skips the check, two calls race it (`rule.forbid.operational-idempotency`) |

## .how each relates to structure

- a guard sits **on top of** a structural rung: an alarm on what the shape already guarantees. it lets a break in the structure surface sooner, so the structure gets fixed sooner. it is never the floor
- a router sits **beside** structure: it picks among intended paths, each of which is structurally sound alone. it never keeps an invariant

## .note: a guard clause is a syntax, not a guard

`rule.require.narrative-flow` calls any early return or throw a "guard clause". that names the shape of the code. an early `throw` on an accident is an `operational.guard`; an early `return` on an intended case is an `operational.router` in guard-clause syntax.

## .see also

- `define.structural-idempotency.demo.surf-school` — each construct, in a lesson scheduler
- `rule.forbid.operational-idempotency` — a router in the structure's place, for idempotency
- `rule.forbid.scattered-invariant-guards` · `rule.forbid.check-then-write` (domain.constraints, domain.transactions) — a guard is never the only enforcement
- `rule.require.failfast` · `rule.forbid.failhide` (mechanic) — a guard fails loud
