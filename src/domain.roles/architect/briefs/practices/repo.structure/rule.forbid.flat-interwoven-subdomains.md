# tldr

## severity: blocker

never lay out a bounded context's subdomains as one flat list, cut by an incidental axis (tier,
grain, ship order, layer), with related subdomains scattered across the cuts.

a reader must see which subdomains belong together before they see any one of them.

---
---
---

# deets

## .what

a **flat interwoven layout** = peer subdomain folders at one level, grouped (if at all) by an axis
that is not the domain: dependency tier, operation grain, the tree that ships it. related subdomains
sit apart; unrelated ones sit side by side.

the smells:

- a top-level cut by **tier, layer, or grain** ("tier 1 — facts", "transformers", "callers")
- **two subdomains about one noun** in different branches (allowance in tier 2, tally in tier 4,
  deposits in tier 1 — all about one surfer's fees)
- **mechanism words as subdomain names** — observability, performance, operation, budget, utils —
  that name a concern of the code, not a noun of the domain
- **a parenthetical that explains the order** ("(deposit → fee → tally)") because the
  structure cannot

## .why

- **no progressive disclosure.** a reader cannot learn the domain top-down; every leaf must be read to
  see the shape
- **the axis rots.** a tier or ship order is a fact about today's code; the domain's nouns outlast it
- **mechanism words collide.** "observability", "performance", "budget" each mean a different fact to a
  neighbor (telemetry; lesson performance; a shop's cost budget)
- **it hides the dependency direction.** when related subdomains scatter, their imports cross the
  whole tree, and cycles hide among the crossings

## .enforcement

- a bounded context's subdomains laid out flat and cut by tier, grain, layer, or ship order =
  **blocker**
- two subdomains about one cluster noun placed in different branches = **blocker**
- a subdomain named for a code concern (observability, performance, utils) where a domain noun
  exists = **nitpick**

## .see also

- `rule.require.subdomains-clustered-by-primary-noun` — the positive pair
- `howto.cluster-subdomains-for-progressive-disclosure` — the moves
- `rule.require.directory.by-primary-noun` (architect) — the file-grain placement, by the filename's primary noun
- `rule.prefer.directory.subdomain-clusters` (architect) — the per-directory nudge (nitpick); this rule grades the whole context
- `rule.forbid.directory.by-secondary-noun` (architect) — the file-grain twin: a directory named for a noun other than the filename's primary noun
- `rule.require.group-by-noun-not-verb` (architect) — group by noun, never by verb
