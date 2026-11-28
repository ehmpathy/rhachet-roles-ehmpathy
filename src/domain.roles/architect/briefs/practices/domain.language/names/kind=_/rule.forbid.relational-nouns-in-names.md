# tldr

## severity: blocker

no noun whose sense depends on a point of view: `peer`, `other`, `related`, `similar`,
`neighbor`, `counterpart`, `fellow`. name what the objects are, never how they relate to the
subject.

a relational noun asks "of whom?" on every read, and it collides with each other relation that
already uses it.

---
---
---

# deets

## .what

a relational noun names a relation, not an object. the object it points at changes with the
subject, so the name carries no fixed sense. move the relation into an articulated argument
(`rule.require.purpose-named-inputs`), and name the objects by what they are.

## .why

- the reader must find the subject before the noun means aught — decode friction on every read
- the word is almost always taken. in the gads route, "peer" already meant a peer reviewer and a
  peer service; a third sense made all three ambiguous
- the real noun hides behind it. "peers" were experiment participants in one service; once named,
  the backbone's own word (`participants`, svc-experiments) turned up

## .the test

can you say what the noun is without "of whom"? no → relational. rename to the objects' kind.

## .examples

### 👎 bad

```
getAllOtherSurfersOfSurfer
getAllRelatedWaveReports
```

### 👍 good

```
getAllSurfers({ in: { spot }, except: { surfer } })
getAllWaveReports({ of: { spots } })
```

the examples come from a surf school (`define.experience._.demo.surf-school`, behaver), so they
teach the shape and assert no real domain's fact. the measured case, `getAllTradePeersOfPro`
(F39), is in the citation below.

## .scope

code names only: objects, operations, arguments, fields. a rule or brief name is prose about a
relation, so `rule.forbid.writes-into-a-peer-domain` or `rule.forbid.multiple-writers-per-resource`
stays. the peer review lanes keep their name too: "peer" there is a declared house term, not a
name in code.

## .enforcement

- a relational noun in an object, operation, argument, or field name = **blocker**

## .citations

> "Peers is ambiguous"

(said of `getAllTradePeersOfPro`, which named experiment participants in one service)

source: the wisher, 2026-10-22, gads route (F39)

## .see also

- `rule.require.purpose-named-inputs` — where the relation goes instead
- `rule.require.term-collision-check` — the collision a relational noun usually causes

---

written by human + beaver 🦫