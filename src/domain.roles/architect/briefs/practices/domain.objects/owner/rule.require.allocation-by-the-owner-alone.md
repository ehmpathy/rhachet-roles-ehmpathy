# tldr

## severity: blocker

a scarce shared resource (credit, budget, a lease, a lock, a quota) is allocated by one service,
its owner. a consumer asks the owner for an allocation and asks again before each use; it never
keeps, tallies, or decides the allocation itself.

a request to the owner's endpoint, decided by the owner's own policy, which may refuse, is a
request, not a command. a call whose caller's policy decides the owner's change is a command, which
`rule.forbid.command-messages` forbids.

a reaction to a past event acts on the event's payload (`rule.require.self-contained-facts`,
`rule.forbid.thin-notifications`). a decision on the current state of a scarce or mutable resource
another of our services owns reads the owner at that moment.

---
---
---

# deets

## .why

- mutual exclusion lives in one place or nowhere. two homes of an allocation let two consumers
  each spend the same credit
- the owner sees every consumer; a consumer sees only itself, so it cannot know what is left

## .the test

for each scarce resource: name the one service that grants, revokes, and tallies it. does any
other service store what is left, or decide whether a use fits? yes → blocker.

## .examples

- 👎 the rentals service stores the lesson credit it was granted and decides spend against its copy
- 👍 the rentals service asks the lessons service "may I spend X under lease L?" at each spend
  decision; the lessons service answers from its own ledger

## .enforcement

- an allocation stored, tallied, or decided outside its owner = **blocker**

## .see also

- `rule.forbid.mirrors-of-intra-org-resources`
- `rule.require.domain-ownership-registry`
- `rule.forbid.command-messages` (domain.events) — a request the owner decides is no command
- `rule.require.consumer-decides` (domain.events) — the owner's policy decides
- `rule.require.self-contained-facts`, `rule.forbid.thin-notifications` (domain.events) — the reaction side

---

written by human + beaver 🦫