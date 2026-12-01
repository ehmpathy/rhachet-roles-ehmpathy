# tldr

## severity: blocker

the head noun after `getOne` / `getAll` names what the operation returns. a name whose noun
differs from its output lies to every reader. the caller's purpose never enters the name
(`For<Purpose>` is forbidden outright; `For<Scope>`, a filter key, is allowed:
`rule.forbid.chained-connectives-in-names`).

---
---
---

# deets

## .what

`getOne<Noun>` returns one `<Noun>`; `getAll<Noun>` returns `<Noun>[]`.

## .the test

does the head noun after `getOne` / `getAll` equal the declared output? no → rename to the
returned noun.

## .why

- the head noun is what a reader scans; it must match the type they will receive
- a name keyed to one caller's purpose hides the output; the next caller reuses a name that lies,
  or forks a duplicate

## .examples

### 👎 bad

```
getAllSurfersForBoardAssignment({ lesson }) → boards     # noun says surfers, output is boards
```

### 👍 good

```
getAllBoards({ in: { lesson } }) → boards
```

## .enforcement

- a `get*` whose head noun differs from its declared output = **blocker**

## .citations

> "same here, makes zero sense; - getAllPeersForSpread is now getAllPeersForPropagation"

source: the wisher, 2026-10-22, gads route (F39, F41)

## .see also

- `rule.require.get-set-gen-verbs` (mechanic): `getOne*` / `getAll*`
- `rule.forbid.chained-connectives-in-names`: the purpose half of this defect (`For<Purpose>` vs `For<Scope>`)

---

written by human + beaver 🦫