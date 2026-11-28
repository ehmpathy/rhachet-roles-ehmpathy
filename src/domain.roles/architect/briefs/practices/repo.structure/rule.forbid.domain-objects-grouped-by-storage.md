# rule.forbid.domain-objects-grouped-by-storage

## .what

domain objects are just domain objects. never sort them into dirs by how they are stored —
`persisted/`, `stored/`, `transient/`, `computed/`. they sit flat in `domain/objects/` (or under a
domain-noun subdomain, never a storage one).

whether an object is persisted is a dao's concern (`access/daos/`), and it can change while the
domain object stays exactly as it is.

## .why

- storage is mechanism; a dir named for it puts the mechanism in the domain's vocabulary
- an object that moves from computed to stored (or back) would have to move dirs, and every import
  with it
- a storage-named dir in one legacy service is a pattern to leave, never to copy: a new object
  follows the target repo's own layout

## .the measured case

a blueprint put new objects (`SurfLesson`, `BoardRental`) under `domain/objects/persisted/`, copied
from a peer service's legacy layout. no other service does that.

## .enforcement

- a new domain object placed in a storage-named dir = **blocker**
- a blueprint that copies a layout from the one legacy example rather than from the target repo's
  own layout = **blocker**

## .see also

- `rule.forbid.mechanism-shaped-domain-objects` — no object invented for a mechanism; this rule: no
  dir either
- `rule.require.directory.by-primary-noun` (architect) — group by domain noun
- `rule.forbid.directory.by-secondary-noun` (architect, upstream inflight) — a storage state is a secondary noun

---

written by human + beaver 🦫
