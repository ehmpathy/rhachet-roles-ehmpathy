# catalog.of=contract-guarantee-part._

## .what

a contract's **guarantee** is what it promises its readers (`define.constraint.kind=guarantee`, domain.constraints). this catalog sets out the parts a guarantee has, the question each part answers, and the brief that owns it. a contract across a release boundary owes every part.

| part | the question it answers | owned by |
|---|---|---|
| **audience** | for whom is the promise made, and how far away are they? | `rule.require.declared-release-boundary-on-contracts` (boundary) |
| **promise** | what does the contract do, in the reader's words? | `define.constraint.kind=guarantee` (domain.constraints) · `rule.require.narrow-contracts` (domain.abstractions) |
| **limits** | how much, how fast, how large may a caller send, and what comes back past that? | `rule.require.declared-limits-on-contracts` |
| **refusals** | when the contract will not act, what named error says so, and what is the fix? | `rule.require.failloud` (mechanic) |
| **exclusions** | what can a reader observe that it must not lean on? | `define.constraint.kind=guarantee`, its exclusions · `rule.forbid.implicit-contracts` (domain.abstractions) |
| **duration** | for how long must the promise stay true, and for which consumers and records? | `define.backcompat` · `rule.forbid.breaks-past-a-release-boundary` · `rule.forbid.backcompat-ceremony-within-a-release` |
| **proof** | what shows the promise is kept? | a blackbox acceptance test that cites the entry: `rule.require.acceptance.blackbox` (mechanic) |

## .which parts a severity owes

the severity of the release boundary sets what is owed (`catalog.of=contract-boundary.kind=release`, boundary). it reads the same for a consumer, apart in place, and for a record, apart in time.

| part | the same release | our own service | our own app | another party |
|---|---|---|---|---|
| audience | by its place alone | declared | declared | declared |
| promise | the signature and its header | itemized | itemized | itemized |
| limits | where a caller can reach one | declared | declared | declared |
| refusals | a named error | a named error | a named error | a named error |
| exclusions | not owed: every caller is in sight | listed where a caller could lean | listed | listed |
| duration | none | until each listed consumer or record is migrated | until the oldest supported version is retired | open-ended |
| proof | the tests of the operation | an acceptance test | an acceptance test | an acceptance test |

## .the test

*for this contract, can each part be answered from the contract alone, with no read of its callers or its code?* each one that cannot is a part the guarantee does not yet have.

## .what a guarantee is not

- not the form of what crosses: that is `structure` (root facts, no flags, no derived views)
- not whether it should cross: that is `isolation`
- not an invariant: we keep an invariant inside, for ourselves; a guarantee is kept for a reader on the far side (`define.constraint._`, domain.constraints)

## .see also

- `define.constraint.kind=guarantee` (domain.constraints) — the term, and an entry's own parts
- `define.backcompat` — the duration part, in full
- `catalog.of=contract-boundary._` (boundary) — the durable boundary and its three kinds
- `catalog.of=contract-boundary.kind=release` (boundary) — the severities
- `philosophy.contracts-insulate-complexity.lesson=leakage` · `.lesson=creepage` · `.lesson=breakdown` (domain.contracts) — why exclusions and limits are parts of the promise
