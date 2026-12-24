# rule.forbid.terms-borrowed-from-foreign-domains

## severity: blocker

never import a word from another industry's vocabulary (retail "list price", a hotel's "rack rate",
a mortgage "rate lock", an insurer's "binder") to name a concept this domain already has. an
analogy may explain a concept in prose; it never names it.

## .the trigger

you justify a term with "like in retail…" or "the closest real-world match is…" → stop. the real
world you need is this one: our code and our wisher.

## .why

- a borrowed word carries its home domain's semantics (one posted price for all buyers) into a
  domain where they are false (one price per lead)
- readers from that domain read the wrong model; readers from ours meet a word no one here says

## .enforcement

a term whose provenance is another industry, where this domain names the concept = **blocker**

## .see also

`rule.require.terms-from-the-territory` · `def.domain-discovery` (architect: the map is not the territory)

---

written by human + beaver 🦫
