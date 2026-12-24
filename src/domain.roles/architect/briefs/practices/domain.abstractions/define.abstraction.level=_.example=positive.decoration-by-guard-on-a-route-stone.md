# define.abstraction.level=_.example=positive.decoration-by-guard-on-a-route-stone

a zoom-in of `catalog.of=tactic.abstraction.level=frame.verb=set.tactic=decoration`: decoration by guard. a real case: a stone and its guard from the deflake route, in the mechanic's skills in this repo.

## .the subject, and its decoration

two files sit side by side:

```
3.plan.stone    # the subject: "propose a plan to deflake each test."
3.plan.guard    # the decoration
```

```yml
# 3.plan.guard
artifacts:
  - $route/3.plan.yield.md

protect:
  - src/**/*

reviews:
  self:
    - slug: has-preserved-test-intent
      say: |
        does the plan preserve test intent?
```

the stone says what work to do. the guard says what must be true before the route moves on. the stone does not mention its guard.

## .the frame, by its construct

| attribute · mechanism | in a route guard |
|---|---|
| constraints | the host runs the guard when the stone is marked as arrived; a stone with an open review does not pass |
| suppliables | `artifacts` (what the stone must yield), `protect` (what it must not touch), `reviews` (each check, with its slug and its question) |
| instances | each `$stone.guard` file |
| the subject decorated | the stone of the same name |
| instantiation | by decoration, declared: a file beside the stone, read by the host |
| enforcement | structural, by abstraction: the host |
| registration | by convention: the stone's own name. a guard under another name is not found |

## .what it teaches

- **the pair is joined by a convention.** `3.plan.guard` decorates `3.plan.stone` because the two share a name. no line in either file points at the other. a decoration made by declaration, registered by convention: three frame tactics in two small files
- **the stone is one step of a lifecycle.** the route owns the order of its stones; the guard is the gate on the move past this one (`tactic=lifecycle`)
- **the work and its gate change apart.** the stone's prose can be rewritten with no edit to the guard, and a review can be added with no edit to the stone
- **the same stone can be gated more or less.** a route with a stricter bar adds reviews to the guard; the stone is the same stone
- **the author of the work cannot weaken the gate by how they do the work.** the guard is not in the stone's hands; the host runs it

## .a guard vs a hook

both are decorations made by declaration, and both leave the subject untouched. they differ in reach:

| | a hook | a guard |
|---|---|---|
| the subject | every subject a filter names | the one step of the same name |
| registration | by enumeration: one list, for the host | by convention: a file beside its step |
| best for | a concern that applies everywhere | a concern specific to one step |

## .see also

- `catalog.of=tactic.abstraction.level=frame.verb=set.tactic=decoration` — the tactic, and its three constructs
- `define.abstraction.level=_.example=positive.decoration-by-hook-on-every-tool-call` — the hook peer
- `catalog.of=tactic.abstraction.level=frame.verb=set.tactic=convention` — how the guard finds its stone
- `catalog.of=tactic.abstraction.level=frame.verb=set.tactic=lifecycle` — the route the stone is a step of
