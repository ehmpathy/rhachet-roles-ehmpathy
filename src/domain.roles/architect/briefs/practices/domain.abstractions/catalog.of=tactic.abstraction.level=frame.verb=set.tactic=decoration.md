# catalog.of=tactic.abstraction.level=frame.verb=set.tactic=decoration

a member of `catalog.of=tactic.abstraction._`. level `frame`: a concern is added to a subject from outside.

## .the move

put one concern in a decoration: a frame whose main suppliable takes the subject to decorate, and whose constraints are the concern. the subject keeps its own contract, and its author writes none of the concern.

## .the construct

| attribute · mechanism | in a decoration |
|---|---|
| constraints | the concern: a cache check, a lock, a log trail, a refusal, a review |
| suppliables | the subject to decorate, and the concern's options |
| instances | each decorated subject |
| instantiation | by decoration: through a wrapper, a hook, or a guard |
| enforcement | structural, by compilation: the subject's contract, the same in as out. a hook or a guard adds the host |
| registration | per construct, below |

## .the constructs of decoration

a decoration is delivered by one of several constructs. they differ in how the concern is attached.

| construct | how the concern is attached | an instance is | registration | ours |
|---|---|---|---|---|
| a **wrapper** | a `with*` call takes an operation and returns one of the same contract | a new operation, ready to call | none: the author applies it at each use | `withSimpleCache`, `withSimpleMutex`, `withLogTrail`, `HelpfulError.wrap` |
| a **hook** | a host calls the concern before or after the subject runs; the subject is not touched | an entry declared to the host: a command and a filter | by enumeration: a list the host reads | a role's `onBoot` and `onTool` hooks |
| a **guard** | a check declared beside a step; the host runs it when the step is reached | a file declared beside the step | by convention: the step's own name | a route stone's guard and its reviews |

a wrapper returns a new subject. a hook and a guard leave the subject as it was, and reach it through a host: each is a decoration made by declaration (`tactic=declaration`).

the registration decides which construct to pick. a wrapper can be forgotten at any one use; a hook or a guard, once declared, cannot. a concern that must never be skipped is a hook or a guard.

## .why

- **one concern, one home.** the lock is written once; forty operations use it, and none can do it wrong
- **the subject stays readable.** its body is its own work
- **decorations stack.** each keeps the subject's contract, so a second one composes with no change to the first
- **the concern can change alone.** a better lock ships in the decoration, and every instance gains
- **a subject can be decorated with no change to it.** a hook reaches every tool call, even a tool written before the hook was

## .the failure it prevents

the concern woven into each body: a lock taken here and released there, a cache check copied with one branch wrong, a term check that one author forgot (`rule.forbid.complected-operations`).

## .the test

*does the decorated subject keep the contract it had?* yes → a decoration. *did the author of the subject write any of the concern?* yes → it leaked out of the decoration.

## .not the `@` syntax

typescript has a `@decorator` syntax on classes. this tactic is the concept, not that syntax; our code is arrow-only, and our decorations are wrappers, hooks, and guards.

## .relations

- `define.abstraction.level=frame._` — the construct of a frame; its instantiation, enforcement, and registration
- `tactic=adapter`, `tactic=convention`, `tactic=declaration`, `tactic=generation`, `tactic=lifecycle` — the peers; a lifecycle's moves are most often made by decoration
- `catalog.of=tactic.abstraction.level=shape.kind=contract.verb=set.tactic=decorate` — the same move, seen on one contract: one concern per operation, added from outside. this member is the frame that delivers it
- `rule.require.hook-wrapper-pattern` (mechanic) — the rule a reviewer loads; its name has two of the constructs
- `rule.forbid.complected-operations` — the failure, as a rule
- `define.abstraction.level=_.example=positive.decoration-by-wrapper-with-an-adapter-suppliable` — wrappers: the cache and mutex family
- `define.abstraction.level=_.example=positive.decoration-by-hook-on-every-tool-call` — hooks: a role's `onTool` hooks
- `define.abstraction.level=_.example=positive.decoration-by-guard-on-a-route-stone` — guards: a stone and its guard
