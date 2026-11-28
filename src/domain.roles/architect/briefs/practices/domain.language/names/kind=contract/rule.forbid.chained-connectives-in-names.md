# tldr

## severity: blocker

at most one connective (`Of`, `In`, `By`, `Per`, `At`, `From`, `With`, `To`) per operation name
(`For` is forbidden outright: `rule.forbid.term=for-in-names`). a second
connective means a second operation hides inside the first — split it. better still, move the
connective out of the name and into an articulated argument.

---
---
---

# deets

## .what

a chain of connectives is a chain of lookups. `…InSpotOfLesson` is two: lesson → spot, then
spot → wave reports. each lookup is its own operation, named for what it returns.

the preferred shape has no connective in the name at all: verb + cardinality + noun, with each
relation stated by the argument that carries it (`rule.require.purpose-named-inputs`).

## .why

- a chain hides an operation. the spot lookup had no name of its own, so no reader saw it
- a chain reads as an idiom. the measured case, `…InServiceOfPro` (F39), read as "in service of
  the pro", which means "to serve the pro"
- a chain grows. each new relation adds a connective, and the name becomes a sentence

## .the test

count the connectives after the verb. two or more → split. one → consider a move into the args.

## .examples

### 👎 bad

```
getAllWaveReportsInSpotOfLesson({ lesson }) → { spot, reports }
```

### 👍 good

```
getOneSpot({ of: { lesson } }) → spot
getAllWaveReports({ in: { spot }, since: { day } }) → reports
```

the examples come from a surf school (`define.experience._.demo.surf-school`), so they teach the
shape and assert no ahbode fact.

## .enforcement

- an operation name with two or more connectives = **blocker**

## .citations

> "what is InServiceOfPro vs Sservice?"

source: the wisher, 2026-10-22, gads route (F39)

## .see also

- `rule.require.purpose-named-inputs` — where the connective goes
- `rule.require.single-responsibility` (mechanic) — one operation, one job

---

written by human + beaver 🦫