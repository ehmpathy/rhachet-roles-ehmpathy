# tldr

## severity: blocker

a blueprint that spans two or more domains carries one **domain ownership registry**: for each
domain (a bounded context, one service), the domain objects it owns, the operations that write
them, and every other domain that reads them and how. each domain object is owned by exactly one
domain, and only that domain writes it. a domain object under two domains, or a writer outside
its owner, is a blocker read off the registry, with no prose to argue it.

---
---
---

# deets

## .the registry

one row per domain object:

| domain object | owner domain | writer operations (all in the owner) | reader domains (how) |
|---|---|---|---|
| `BoardLease` | svc-lessons | `genBoardLease`, `delBoardLease` | svc-rentals: `svcLessons.getOneBoardLease`, at each decision |
| `Rental` | svc-rentals | `setRental` | — |
| `VendorCharge` (extra-org) | the vendor; mirrored in svc-payments, as a cache | the mirror sync | svc-payments: its mirror |

## .the checks

1. each persisted domain object in the blueprint is one row
2. its owner domain is the one whose `domain/objects/` keeps it; no other domain keeps it
3. every writer operation lives in the owner domain
4. a reader domain reads through the owner's contract at decision time, never through its own
   dao or cache (`rule.require.read-the-owner-at-decision-time`)
5. a domain object under two domains = two owners = blocker. the one exception is an extra-org
   mirror, and its row names the vendor as owner

## .why

ownership is structure, so it is checked as structure. prose ("a local mirror of the lessons
service's lease") argues ownership away; a registry with one owner column cannot. a reviewer who
reads one operation at a time never sees two domains persist one object; the registry puts both
on one line.

## .enforcement

- a multi-domain blueprint with no domain ownership registry = **blocker**
- a domain object with two owner domains, or a writer outside its owner = **blocker**
- a persisted domain object absent from the registry = **blocker**

## .see also

- `rule.forbid.mirrors-of-intra-org-resources`
- `rule.require.allocation-by-the-owner-alone`
- `rule.require.one-writer-per-fact`
- `rule.require.native-terms-per-bounded-context`

---

written by human + beaver 🦫