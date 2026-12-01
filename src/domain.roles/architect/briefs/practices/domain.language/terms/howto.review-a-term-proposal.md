# howto.review-a-term-proposal

## .what

every proposed term passes all twelve dimensions below, each with a written answer, before it is
offered. one failure is enough to withdraw it. the dimensions are independent: a term can be free
of collisions and fail eight others.

## .the twelve dimensions

| # | dimension | the question | "list price" / "agreed price" failed because |
|---|---|---|---|
| 1 | **territory** | does the code, the wisher, or a ruled record already name it? | `JobLeadCost.predictedPrice` / `realizedPrice` exist; the wisher said "computed price", "official price" |
| 2 | **truth** | does every word state a fact the domain has? | no party "agreed" to a per-lead price; the ads service posts no "list" |
| 3 | **bounded context** | is it the native word of the context that owns the concept? | "list price" is retail-shop vocabulary; neither svc-ads-online-search nor svc-jobs speaks it |
| 4 | **output** | does the name describe what the concept actually is, at its true grain? | a list price is one posted price per product for all buyers; ads computes a price per lead (per pro, per service, per day) |
| 5 | **house family** | does it join the house's extant synonym family? | the house pair is `expected` / `detected` (predicted, estimated → expected; realized → detected); "agreed" and "list" belong to no family |
| 6 | **ruled history** | was this name already settled? | F43 ruled `predictedPrice → expectedPrice`; the proposal reopened it |
| 7 | **scope** | does it answer the question asked, and only that? | asked for a role pair; answered with a price pair plus a field rename |
| 8 | **pair symmetry** | if a pair, do both words sit on one axis? | "list" (a posted source) and "agreed" (a consent state) lie on two different axes |
| 9 | **commitment** | does it name the right party to the right promise? | the stamp is the platform's own obligation to honor; "agreed" moves the commitment onto the pro, who never made one |
| 10 | **legal hazard** | could the word, read by a customer or counsel, imply a contract we do not have? | "agreed price" reads as a negotiated contract term with the pro, which counsel would have to defend |
| 11 | **method** | was it read off the territory, or chosen by elimination from a candidate list? | candidates from retail, mortgages, insurance, struck for collisions; the survivor offered |
| 12 | **evidence** | is the discovery persisted in a `domain.terms` cluster with rejected alternatives? | none: no discovery move, no cluster |

## .the forbid rule behind each dimension

| # | forbid rule |
|---|---|
| 1 | `rule.forbid.term-proposals-without-a-territory-read` · `rule.forbid.ungrounded-words-in-names` |
| 2 | `rule.forbid.unverified-facts-in-names` |
| 3 | `rule.forbid.terms-borrowed-from-foreign-domains` |
| 4 | `rule.forbid.names-that-misname-the-output` |
| 5 | `rule.forbid.mixed-synonym-families` |
| 6 | `rule.forbid.relitigation-of-ruled-names` |
| 7 | `rule.forbid.answers-beyond-the-question` |
| 8 | `rule.forbid.pairs-across-two-axes` |
| 9 | `rule.forbid.terms-that-shift-a-commitment` |
| 10 | `rule.forbid.terms-that-imply-an-absent-contract` |
| 11 | `rule.forbid.terms-chosen-by-elimination` · `rule.require.trust-but-verify` |
| 12 | `rule.require.persist-domain-term-evidence` (architect) |

## .how

1. answer dimension 1 first. if the territory names it, stop: that is the term, and dimensions
   2–12 only confirm it
2. for a genuinely new concept, run a discovery move (`howto.domain-discovery`), then answer all
   twelve, written down
3. offer the term with its twelve answers attached, or withdraw it

## .enforcement

- a term offered with any dimension unanswered = **blocker**
- a term offered that fails any dimension = **blocker**

## .see also

- `rule.require.terms-from-the-territory` — the method rule
- `rule.require.term-collision-check` — one input to dimension 3, never the whole review
- `rule.forbid.names-that-misname-the-output` · `rule.forbid.unverified-facts-in-names` ·
  `rule.forbid.mixed-synonym-families` · `rule.prefer.symmetric-term-pairs` (architect,
  `names/kind=_`; the ergonomist twin grades human-read surfaces) ·
  `rule.require.model-facts-as-commitments`

---

written by human + beaver 🦫
