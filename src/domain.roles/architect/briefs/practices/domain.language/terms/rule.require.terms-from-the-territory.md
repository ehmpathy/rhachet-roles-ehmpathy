# rule.require.terms-from-the-territory

## .what

a term is read off the territory, never generated and filtered. before any word is proposed,
read what already names the concept, in this order:

1. the extant code that has it (field names, doc comments, operation names)
2. the wisher's own words about it, verbatim
3. the ruled fulcrums and term clusters that already settled it

if those name it, that is the term. a new word is a last resort; it arrives with discovery
evidence (`def.domain-discovery`, `rule.require.persist-domain-term-evidence`) and passes every
dimension in `howto.review-a-term-proposal`.

## .forbidden

- a term chosen **by elimination**: candidates listed, each struck for a collision, the survivor
  proposed. a collision check proves a word is free, never that it is true
- a term borrowed from another domain's map (retail "list price", a mortgage "rate lock") where
  this domain already has its own word
- a term that asserts a fact the territory does not have ("agreed" where no party agreed)
- a rename of a name already ruled, slipped into an answer to a different question

## .the measured case

asked for a better word than deriver/officiator, the reply offered "list price" (ads) and "agreed
price" (on the lead), and proposed to redirect the ruled F43 rename to `agreedPrice`. the wisher:
"absolutely [...] not. what the dumbass dipshit terms is this".

| layer | what went wrong |
|---|---|
| 1. the defect | "list price" is retail jargon; no ads service posts a price list. "agreed" claims a negotiation the pro never had. both invented, with no discovery |
| 2. the method | candidates came from other domains' maps (retail, mortgages, insurance) and were struck one by one for collisions; the survivor was offered as if the checks proved it. the territory sat unread: `JobLeadCost` names `predictedPrice` ("the price that we predicted the lead costs") and `realizedPrice`; F43 ruled `predicted → expected`; the wisher said "computed price" and "official price". the reply even argued "expected" was wrong since the price is "not a forecast", against the doc comment it had just read |
| 3. the premise | every miss of the day shares it: a question about the domain treated as a design space to fill with options and prune, not a discovery of what already is. the checks felt like rigor; they tested for the absence of conflict, never for the presence of truth. and the answer reached past its question to reopen a settled name |

the twelve dimensions on which the proposal fails are itemized in `howto.review-a-term-proposal`.

## .the test

> **where does this word already appear — in the code, in the wisher's words, in a ruled
> record?**

cite it. no citation → do not propose it; read more first. a reply that cannot cite the
territory says so, and asks.

## .enforcement

- a proposed term with no citation from the code, the wisher, or a ruled record = **blocker**
- a term chosen by elimination over a collision list = **blocker**
- a term that asserts a fact the territory does not have = **blocker**
- a ruled name reopened in an answer to a different question = **blocker**

## .see also

- `howto.review-a-term-proposal` — the twelve dimensions
- `def.domain-discovery` (architect) — exhume, not invent; the map is not the territory
- `rule.require.term-collision-check` — necessary, never sufficient
- `rule.always.ask-whether-before-who` — the same premise, at the boundary

---

written by human + beaver 🦫
