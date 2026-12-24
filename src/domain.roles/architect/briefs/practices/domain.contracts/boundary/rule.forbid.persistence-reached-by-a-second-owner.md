# rule.forbid.persistence-reached-by-a-second-owner

## .what

every persisted shape has one owner: the component whose operations write it. no other component reads it or writes it where it is kept. a second component that wants the fact asks the owner, through the owner's contract.

```
persisted(shape)  ⟹  exactly one owner reads and writes it in place
```

this is what keeps persistence a release boundary apart in time alone (`catalog.of=contract-boundary.kind=release`): its far side is the owner's own past, and no one else.

## .why

- a second reader of a table makes the table's layout a contract no one declared. the owner can no longer migrate its own records on its own schedule: a boundary apart in time has silently become one apart in place too, with a consumer on no list
- a second writer runs on a path the owner's invariants never see
- the owner's contract, however well drawn, protects no part of what is reached around it

## .the smell

- a query against a peer's table, schema, bucket, or cache
- a dao of one component imported by another
- two components configured with one database credential
- a report, a job, or a migration that joins across two owners' storage
- "it is read-only" given as the reason

## .the test

*for each persisted shape: which one component may run a query against it?* one name → sound. two names, or "any service that needs it" → a second owner has reached it.

## .the cure

1. name the owner
2. move each other reader to the owner's contract: a read of the smallest fact, or the owner's published events
3. move each other writer to the owner's domain operation
4. remove the second component's access to the storage itself
5. an analytical read over history goes to an analytical copy, fed one way (`rule.forbid.analytical-scans-on-live-storage`, domain.taxonomy)

## .what is not a second owner

- a read-only, event-fed copy that a peer keeps in its own storage, of the fields it acts on: the peer owns that copy (`rule.require.one-writer-per-fact`, domain.objects/owner)
- an analytical warehouse fed one way from the owner
- the storage engine's own replica

## .enforcement

- a component that writes another owner's persisted shape in place = **blocker**. harm: the owner's invariants run on no path that write takes
- a component that reads another owner's persisted shape in place = **blocker**. harm: the owner's next migration breaks a reader it could not list
- one storage credential used by two components = **nitpick**, where no reach is found yet

## .see also

this rule names the class. each of these rules bans one face of it:

- `rule.forbid.writes-into-a-peer-domain` · `rule.require.one-writer-per-fact` (domain.objects/owner) — the write
- `rule.forbid.command-messages` · `rule.forbid.multiple-writers-per-resource` (domain.events) — a write to a peer's storage, and an endpoint that exposes dao access
- `rule.forbid.multiplicative-composition` (domain.constraints) — the read of another part's storage
- `philosophy.contracts-insulate-complexity.lesson=thermal-bridge` (domain.contracts) — one side path defeats the contract
- `catalog.of=contract-boundary.kind=release` — persistence as the release boundary, apart in time
