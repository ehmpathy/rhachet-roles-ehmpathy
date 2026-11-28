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
| `Rental` | svc-rentals | `setRental` | svc-lessons: an event-fed, read-only copy of `status` for its schedule view; decisions read `svcRentals.getOneRental` |
| `VendorCharge` (extra-org) | the vendor; mirrored in svc-payments, as a cache | the mirror sync | svc-payments: its mirror |

## .the checks

1. each persisted domain object in the blueprint is one row
2. its owner domain is the one whose `domain.objects/` keeps it; no other domain writes it. a
   reader may keep a read-only, event-fed copy of the fields it acts on
   (`rule.require.one-writer-per-resource`); the entry names that copy under "how"
3. every writer operation lives in the owner domain
4. a reader domain decides through the owner's contract at decision time, never from its own
   dao, cache, or event-fed copy (`rule.require.read-the-owner-at-decision-time`)
5. a domain object under two domains = two owners = blocker. two exceptions: an extra-org mirror,
   whose entry names the vendor as owner, and a read-only, event-fed copy, which owns naught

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
- `rule.require.one-writer-per-resource` · `rule.forbid.multiple-writers-per-resource` (domain.events)

---

written by human + beaver 🦫