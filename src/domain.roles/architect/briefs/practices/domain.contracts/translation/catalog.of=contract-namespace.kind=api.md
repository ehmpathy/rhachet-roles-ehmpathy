# catalog.of=contract-namespace.kind=api

## .what

`Api*` = a contract we own, published for external parties, across the auth boundary. the prefix is reserved for them: it is the signal that a fact goes over the wire to software we do not release.

## .the constraints on `Api*`

| constraint | rule |
|---|---|
| it declares its own type for each object and event that crosses, at least as an alias (`ApiPartner.LessonMutatedEvent`), never the `Svc*` type | `rule.forbid.contract-types-borrowed-across-namespaces` |
| it carries only what each party is authorized to see: filtered by object and by field | `rule.forbid.unfiltered-facts-across-the-auth-boundary` |
| every input is untrusted until verified, on the party's own credentials and grants | `rule.forbid.unverified-inputs-past-the-auth-boundary` |
| each exposed concept is a promise a party builds on; expose the least | `philosophy.contracts-insulate-complexity.purpose=evolvability` (domain.contracts) |
| its limits are declared | `rule.require.declared-limits-on-contracts` (domain.contracts/guarantee) |
| it serves external parties only; our own app has `App*` | `rule.forbid.mislabeled-contract-namespaces` |
| an outbound `Api*` stream is a translation of the `Svc*` stream, event by event | `rule.forbid.event-streams-shaped-by-usecase` (domain.events) |

## .what sets `Api*` apart from `App*`

both cross the auth boundary. `Api*` moves at the pace of the slowest party, and its auth is a party's grants, where `App*` moves at our pace on an actor's session. the two often share types by alias; each still declares its own.

as with `App*`, the namespace is the explicit list of what we externalize to parties: each object and attribute in it is sent out by choice (`philosophy.own-inside-translate-at-the-edge`).

that choice is costly here above all: we cannot list a party's consumers, and we invited them to build on it, so each externalized concept carries the longest backcompat promise we make, open-ended (`philosophy.own-inside-translate-at-the-edge`).

## .the test

*is the far side another party's software, on its own credentials?* yes → `Api*`.

## .see also

- `catalog.of=contract-namespace._` — the four kinds, side by side
- `catalog.of=contract-namespace.kind=app` — the other kind across the boundary
- `catalog.of=contract-boundary.kind=control` (domain.contracts/boundary) — intra-org vs extra-org
