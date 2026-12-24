# define.backcompat

## .what

**backcompat** = the duty to keep a contract's guarantee true for every reader already released, until each one has moved.

a contract makes a promise. the promise is its **guarantee** (`define.constraint.kind=guarantee`, domain.constraints): what it does, what a reader must not lean on, and the proof. backcompat is that same promise, kept over time.

```
guarantee   = what the contract promises
backcompat  = for how long the promise must stay true, and for whom
```

## .when it is owed

where the far side of a shape cannot change in the same commit as the shape. that is the release boundary, and its severity sets the length (`catalog.of=contract-boundary.kind=release`, boundary). the far side is a consumer (apart in place) or a record (apart in time); the duty is the same for both:

| severity | apart in place: the consumer | apart in time: the record | owed until |
|---|---|---|---|
| the same release | a caller in the same repo | a value in memory | not owed: change both sides in one commit |
| our own service | a service of ours | a record in our own storage | each listed consumer or record is migrated |
| our own app | an app of ours | a record on a device | the oldest supported version is retired |
| another party | their software | a record they keep | open-ended: a major version, notice, an overlap |

## .what it covers

what the guarantee itemizes, and no more:

| part of the contract | covered? |
|---|---|
| the promise: the fields, their sense, the named errors, a transition such as idempotency | yes |
| the declared limits: the largest payload, the highest rate, the range of each value | yes: a limit made tighter is a break (`rule.require.declared-limits-on-contracts`) |
| the exclusions: the order of a list, the text of an error, the shape of an id | no: that is why they are listed |
| what a reader can observe that no one declared | not until it is declared or excluded; left open, readers lean on it and it becomes a promise by accident |

## .the two ways to size it wrong

| the miss | what happens | the rule |
|---|---|---|
| too weak | a reader we cannot release is broken by our commit | `rule.forbid.breaks-past-a-release-boundary` |
| too strong | an old shape is kept, by ceremony, for readers we could have changed in one commit | `rule.forbid.backcompat-ceremony-within-a-release` |

## .how it is paid

1. add, never alter: the new shape beside the old
2. migrate each consumer and each record, by the means its severity allows
3. remove the old shape once its last consumer and its last record are gone

## .the test

*the day this shape changes: which consumers and which records carry the old one, and can each change with it?* all can, in the commit → no backcompat is owed. one cannot → it is owed, at that one's severity.

## .what backcompat is not

- not the durable boundary: that says a reader beyond the writer's context exists, and binds the form of the shape. a reader in the same release makes a shape durable, and owes no backcompat (`catalog.of=contract-boundary._`, boundary)
- not a version number: a version is one way to pay it at the highest severity
- not a promise about internals: what is not in the guarantee is free to change

## .see also

- `catalog.of=contract-guarantee-part._` — the seven parts of a guarantee; backcompat is its duration
- `define.constraint.kind=guarantee` (domain.constraints) — the promise itself: its parts, its proof
- `catalog.of=contract-boundary.kind=release` (boundary) — the severities that size it
- `rule.forbid.breaks-past-a-release-boundary` · `rule.forbid.backcompat-ceremony-within-a-release` — the two misses
- `rule.require.declared-limits-on-contracts` — the limits a guarantee carries
- `philosophy.contracts-insulate-complexity.purpose=evolvability` (domain.contracts) — what crosses, ossifies
