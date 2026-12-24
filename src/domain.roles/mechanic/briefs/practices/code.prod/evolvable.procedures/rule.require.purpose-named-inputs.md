# tldr

## severity: blocker

an operation input's key names its purpose in the operation, not the kind of input it is.
key each input by the preposition of its purpose — `of` (dereference), `by` (filter), `per` (one
result per x), `in` (scope), `at` (time), `since`, `from`, `into`, `with`, `except`, `among` — so
the call reads aloud as a sentence.

`({ surfer, surfers })` forces a decode: which is the subject, which the candidates? `({ in: {
spot }, except: { surfer } })` says it.

---
---
---

# deets

## .why

- a bare noun hides its purpose: two inputs of one kind differ by a final `s`, and the reader must
  open the body to learn which is which
- a purpose in the key cannot be confused: `except: { surfer }` cannot be read as the subject
- the relation moves out of the name, so a name stays verb + cardinality + noun

precedent in ehmpathy packages: `getDuration({ of: { range } })`, `priceMultiply({ of, by })`,
declastruct `getCustomer({ by: { unique } })`.

## .the test

read the call aloud, keys as words. does each input's purpose come through with no look at the
body? no → key it by its purpose. two keys that differ only by number (`surfer` / `surfers`,
`item` / `items`) never pass.

## .scope

- domain operations and their contracts
- a lone input whose purpose the verb already makes plain may stay bare: `asIsoPrice(x)`,
  `setCustomer({ customer })`. a second input → key both
- `for` never serves as a key: it reads as purpose or as input (`rule.forbid.chained-connectives-in-names`, architect — the home of the `for` rule)

## .demo

```ts
// 👎 purposes hidden
getAllSurfersInSpot({ surfer, surfers });
getAllSurfers({ spot, surferExcluded });

// 👍 purposes keyed
getAllSurfers({ in: { spot }, except: { surfer } });
getOneSpot({ of: { lesson } });
getAllWaveReports({ of: { spots } });
```

## .enforcement

- two or more inputs, any not keyed by its purpose = **blocker**
- two keys that differ only by number = **blocker**

## .see also

- `rule.require.named-args` (mechanic) — the parent: named, one level down; this rule: named by purpose
- `rule.require.input-context-pattern` (mechanic) — the `(input, context)` shape these keys fill
- `rule.forbid.chained-connectives-in-names` (architect) — the relations move here from the name

---

written by human + beaver 🦫
