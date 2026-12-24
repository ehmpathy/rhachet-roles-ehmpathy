# tldr

## severity: blocker

where a written house law speaks, it outranks a habit from elsewhere. a generic engineer's default
(defense in depth, graceful degradation, cache it, tolerate faults, one global word) never
overrides a house brief that rules the other way. before a design choice that rests on a habit,
search the house briefs; where one rules, it wins.

---
---
---

# deets

## .what

scope: written house law only, a brief or a recorded verdict. where the house is silent, this rule
says naught; a habit there is a best guess, and a best guess is itemized as a fulcrum
(`rule.always.itemize-the-fulcrums-you-best-guess`, driver).

bound: a house brief outranks a habit, not a measurement. where evidence shows the brief itself is
wrong for a case (an incident, a measured cost it did not foresee), the cure is a fix to the brief,
on record, never a quiet design that walks past it (`rule.forbid.workarounds`, driver).

common habits, and the house laws that rule against them in this house (the architect mod):

| generic default | house law |
|---|---|
| tolerate a peer's outage; degrade gracefully | intra-org faults are cured at the source (`catalog.of=contract-boundary.kind=control`) |
| keep a local copy to cut calls or survive faults | intra-org facts are read from their owner (`rule.forbid.mirrors-of-intra-org-resources`) |
| a guard should not block on its own fault | guards fail closed (`rule.forbid.guards-that-open-on-their-own-failure`) |
| one canonical word across the whole system | native words per bounded context (`rule.require.native-terms-per-bounded-context`) |
| keep backups of external data | extra-org resources are mirrored as a cache, never as a backup (`rule.forbid.mirrors-of-intra-org-resources`) |

## .the test

per design choice: is it a house rule, or a habit from elsewhere? a habit → search the briefs. a
brief rules the other way → the brief wins, and the design changes, unless the brief is measured
wrong; then fix the brief.

## .why

a generic default reads as obviously right, so it is the choice least likely to be checked. it
ships under the author's confidence rather than the house's law. the house law exists exactly where
the house learned the generic default was wrong for it.

## .example

surf school. 👎 the lesson desk keeps a copy of each surfer's waiver in case the waiver desk is
down, a sound habit elsewhere. the house brief says a fact is read from its owner, and an owner's
outage is cured at the owner. 👍 the lesson desk reads the waiver desk; a waiver desk outage is a
waiver desk fix.

## .enforcement

- a design that applies a generic default a written house brief rules against = **blocker**

## .demos

- `rule.forbid.generic-defaults-over-house-law.demo=five-habits-one-blueprint.md`

## .see also

- `catalog.of=contract-boundary.kind=control`
- `rule.always.search-verdicts-before-a-proposal` — the search this rule owes

---

written by human + beaver 🦫
