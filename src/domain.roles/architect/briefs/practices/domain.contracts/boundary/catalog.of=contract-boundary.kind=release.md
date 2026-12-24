# catalog.of=contract-boundary.kind=release

## .what

a **release boundary** = the line on a shape whose two sides release apart. it is not a yes or a no: it carries a **severity**, which says how strong the backcompat promise is and how long it lasts.

two sides are apart in one of two ways, and each is a release boundary in full:

| apart in | the near side | the far side | what crosses the line |
|---|---|---|---|
| **place** | our code of today | other code of today: a consumer | a call, a payload, an export |
| **time** | our code of today | a record that the code of another day wrote | a persisted shape |

a consumer released last month and a record written last month are the same fact seen two ways: each fixed a shape that today's commit cannot reach.

two questions set the severity, for either way:

1. *can we list every consumer, or every record, of this shape?*
2. *can we migrate each one, on our own schedule?*

## .the severities

| severity | list all? | migrate them? | apart in place: the consumer | apart in time: the record | backcompat owed |
|---|---|---|---|---|---|
| **the same release** | yes, in the same change | yes, in the same commit | a parameter, a file's export, a subdomain in the same repo | a value in memory; a cache rebuilt on deploy | none: both sides change together |
| **our own service** | yes: a search of our own repos, or of our own storage | yes, on our schedule | a service of ours, deployed apart (`Svc*`) | a record in our own storage | until each listed consumer or record is migrated |
| **our own app** | the code, yes; what is in use, no | only as old versions retire | an app of ours, released apart (`App*`) | a record kept on a device by an old version | until the oldest supported version is retired |
| **another party** | no: out of our sight | no | another party's software (`Api*`, a published package, a cli) | a record another party keeps: an exported file, an event they retained | open-ended |

the severity rises as the list grows dim and our power to migrate shrinks.

## .one owner per persisted shape

apart in time, the far side of a record in our own storage is always one owner: the component that wrote it. no second component reads or writes another's persistence (`rule.forbid.persistence-reached-by-a-second-owner`). a write goes through the owner's operation (`rule.forbid.writes-into-a-peer-domain`, `rule.require.one-writer-per-fact`, domain.objects/owner · `rule.forbid.command-messages`, domain.events), and a read of a peer's storage is a reach past its promise (`rule.forbid.multiplicative-composition`, domain.constraints).

so a persisted shape raises neither the control question nor the auth question: both sides are the same owner, at two points in time. persistence that two components reach has gained a second far side, apart in place, that no contract declares.

## .what the severity decides

| | the same release | our own service | our own app | another party |
|---|---|---|---|---|
| a guarantee is itemized (`define.constraint.kind=guarantee`, domain.constraints) | no | yes | yes | yes |
| the proof that a concept must be exposed (`rule.forbid.unproven-contract-surface`, isolation) | the code: its caller is there to read | the list of its callers | written, with citations | written, with citations |
| a type of its own for what crosses, at least an alias (`rule.forbid.contract-types-borrowed-across-namespaces`, translation) | no | no: the owner's type is the contract | yes | yes |
| a break of the shape needs | one commit | a migration of each listed consumer or record, then the change | support for the old shape until the old versions retire | a major version, and a long overlap |
| a lock may span it (`rule.forbid.locks-across-release-boundaries`, domain.transactions) | yes | yes, on our own shared infra | no | no |

each rule named here owns its own line. this brief owns only the term and its severities.

## .how a contract declares its severity

- by its prefix, where it has one: `Svc*`, `App*`, `Api*` (`catalog.of=contract-namespace._`, translation)
- by its place, where it has none: a file's export inside one repo is the same release; a package's public entry, a cli, a public endpoint is another party's
- by where it is persisted: a declared domain object in our own storage is our own service; a shape kept on a device is our own app; a file or event handed to another party is theirs
- in words, where neither says it: the contract's own header names who may consume it

a contract with no declared severity is read at the highest one that its reach allows (`rule.require.declared-release-boundary-on-contracts`).

## .the test

*the day this shape must change in a way that breaks a consumer or a record: who or what must move, and can we make it?*

- no one but the author, in the same commit → the same release
- teams we can name, or records in our own storage, on our schedule → our own service
- people who must update an app, or records on their devices → our own app
- parties we cannot name, or records they keep → another party

## .what a release boundary is not

- not a folder, a layer, or a subdomain: those say how code is arranged. two subdomains in one repo are the same release
- not the control boundary: that asks whether we own the far side (`catalog.of=contract-boundary.kind=control`). our own app is ours, and still released apart
- not the auth boundary: that asks whether the caller is already proven (`catalog.of=contract-boundary.kind=auth`)

`catalog.of=contract-boundary._` sets the three side by side.

## .why

- the cost of a contract is the cost of its change, and that cost is set by who must move with it
- a promise sized to the wrong severity fails both ways: too weak, and a consumer we cannot reach is broken; too strong, and a contract we could change in one commit is kept by ceremony
- one named line lets every rule that depends on it say from which severity up it applies, and cite this brief for the rest

## .see also

- `catalog.of=contract-boundary._` — the three boundaries a contract may cross
- `rule.require.declared-release-boundary-on-contracts` — every contract says its severity
- `define.backcompat` (guarantee) — the promise kept over time, which this boundary sizes
- `rule.forbid.breaks-past-a-release-boundary` · `rule.forbid.backcompat-ceremony-within-a-release` (guarantee) — the two ways a promise is sized wrong
- `define.constraint.kind=guarantee` (domain.constraints) — the promise made at a release boundary
- `philosophy.own-inside-translate-at-the-edge` (translation) — the consumers we can see set the length of a promise
