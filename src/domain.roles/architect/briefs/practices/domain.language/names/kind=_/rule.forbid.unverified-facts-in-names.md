# tldr

## severity: blocker

a qualifier that names a state or fact — `Consented`, `Verified`, `Active`, `Approved`, `Eligible`
— must point at a field or state the backbone stores. a name that implies a fact nobody stores is a
false claim, made in the place readers trust most.

if the fact is new, say so: declare it, give it a home (a fulcrum), and keep it out of names that
read as extant.

---
---
---

# deets

## .what

for each state qualifier in a name, name the field that stores it: the domain object, the
attribute, the repo, the line. none → the name asserts a fact that does not exist.

the same stands for prose that labels a fact "extant" or "already stored" — each such label carries a
repo + path cite, or it goes.

## .why

- a name is read as settled. `getAllPeersConsentedInTrade` told every reader consent was stored;
  a search of `ahbode/*` found no consent or opt-in fact in any domain object
- a false fact hides a real decision. participation in the hillclimb is a new fact, and where it
  lives (svc-protools, svc-experiments, or svc-service-providers) was an open question the name
  buried — it surfaced only as F40 once the name was challenged
- a false fact skips the work. no one plans to build what the name says is already there

## .the test

point at the field that stores this state. can't → drop the qualifier, or declare the fact as new
and open its home.

## .examples

the examples come from a surf school (`define.experience._.demo.surf-school`, behaver), so they
teach the check and assert no real domain's fact.

### 👎 bad

```
getAllSurfersVerified({ in: { spot } })   # no Surfer field stores a verified state
"a surfer's waiver is an extant fact in the lesson service"
```

### 👍 good

```
getAllSurfers({ in: { spot } })           # no state claimed; the name asserts what Surfer stores
"the surfer's spot is extant (SurfLesson.spot); the waiver is new, home open"
```

the measured case, `getAllPeersConsentedInTrade` (F40): no consent fact sat in any `ahbode/*`
domain object, and the blueprint called a pro's trade and consent "extant facts".

## .enforcement

- a state qualifier in a name with no field that stores it = **blocker**
- "extant" / "already stored" with no repo + path cite = **blocker**

## .citations

the gads route blueprint (3.3.1) called a pro's trade and consent "extant facts"; the search
of 2026-10-22 found neither. recorded in F40.

## .see also

- `rule.forbid.ungrounded-words-in-names` — the general case
- `rule.forbid.questions-the-territory-answers` (mechanic) — the search that proves a fact:
  `rhx git.repo.get lines --repos '<org>/*' --words '<field>'`
- `rule.require.fact-home-matches-fact-scope` — where the new fact should live

---

written by human + beaver 🦫