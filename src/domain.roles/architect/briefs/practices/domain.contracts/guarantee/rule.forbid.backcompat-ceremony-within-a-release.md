# rule.forbid.backcompat-ceremony-within-a-release

## .what

never pay for backcompat that the severity of the release boundary does not owe (`catalog.of=contract-boundary.kind=release`). where every consumer is in sight and can be changed with the contract, change them: no version suffix, no shim, no deprecated twin, no flag for the old path.

the far side is a consumer (apart in place) or a record (apart in time); the rule is the same for both.

| severity | ceremony that is not owed |
|---|---|
| the same release | any: a `V2` beside the old, a deprecated export, an adapter from old to new, a written proof for a parameter; a reader for an old shape of a value that is never persisted |
| our own service | a version kept after its last listed consumer has migrated; a reader for an old record shape kept after the last such record was migrated; a promise to consumers that no search finds |

## .why

- an old shape kept for no one is code that must be read, tested, and kept right, for no consumer
- two shapes of one contract inside one release are two paths; the cases multiply
- "in case someone depends on it" is a guess about consumers that a search could answer
- ceremony spent where it is not owed is care taken from where it is: the contracts another party builds on

## .the smell

- `getSurferV2` beside `getSurfer`, in one repo, with every caller in sight
- `@deprecated` on an export that only this repo imports
- a flag that selects the old behavior, with no consumer that sets it
- a shim between two internal modules
- a change delayed for a deprecation cycle between two of our own services, with two callers

## .the test

*can every consumer of the old shape be listed, and changed, before or with this release?* yes → change them, and delete the old shape. no → backcompat is owed; pay it at its severity.

## .the cure

1. list the consumers: a search of the repo, or of our own repos
2. change each to the new shape, in the same commit or by a migration with an end
3. delete the old shape, its tests, and its flag

## .what is not a break

- an old shape kept while a migration of listed consumers is under way, with its end named
- backcompat at an `App*` or `Api*` boundary: it is owed there (`rule.forbid.breaks-past-a-release-boundary`)
- an alias at an external boundary: it opens naught, and is owed by the far side (`rule.forbid.contract-types-borrowed-across-namespaces`, translation)

## .enforcement

- two shapes of one contract kept within the same release = **blocker**
- an old shape of a `Svc*` contract kept after its last listed consumer migrated = **nitpick**
- a deprecation notice on a contract whose every consumer is in the same repo = **nitpick**

## .note

no found case is recorded beside this rule.

## .see also

- `define.backcompat` — the duty this rule keeps from excess
- `catalog.of=contract-boundary.kind=release` (boundary) — what each severity owes
- `rule.forbid.breaks-past-a-release-boundary` — the opposite miss
- `rule.prefer.wet-over-dry` (mechanic), `philosophy.domain-as-a-garden` — inside a release, decompose and change freely
