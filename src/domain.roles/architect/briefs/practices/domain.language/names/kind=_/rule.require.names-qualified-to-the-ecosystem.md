# tldr

## severity: blocker, where the repo declares a product taxonomy; nitpick elsewhere

qualify a domain name to the widest scope that will ever read it, not the repo that first wrote it.

the rule bites at blocker only where the ecosystem declares a product taxonomy to qualify by. a
repo with none (a single-product service, a package like this one) has no path to prefix; there an
underqualified name is a nitpick, and its plain domain noun stands (`customer`, `invoiceDraft`,
per `rule.require.ubiqlang`).

a name that reads clear inside one service reads blank across the ecosystem. the subject leads
with the ecosystem's own taxonomy path, then narrows to the channel only where the channel matters.

---
---
---

# deets

## .what

every domain object, persisted table, event, and cross-service contract carries a **subject**
qualified to the ecosystem:

```
{taxonomy path}{channel, where it matters}{noun}
```

- **taxonomy path** — the ecosystem's declared product hierarchy, e.g. `ProtoolsLeadgen…` for
  `protools.leadgen`
- **channel** — only when the fact is specific to one channel, e.g. `…GoogleAds…` for a google ads
  campaign lease; omit it when the fact spans channels (payment terms, credit)
- **noun** — the domain's own word for the fact

## .why

- **a repo is not the reader.** facts outlive the service that minted them: they cross into
  ledgers, reports, warehouses, other services' clients, and conversations with folks who never
  open the repo. there, `PauseEvent` has no referent — pause of what, for whom?
- **one ecosystem, many products.** a word that is unique in one service (`ads`, `credit`, `rail`,
  `pro`) collides the moment a second product or tactic needs the same concept
- **qualification is cheap once, expensive later.** a rename across tables, daos, clients, and
  downstream consumers costs a migration; a long name costs a few characters

## .the test

for each name, ask: **"read cold, outside this repo, by a teammate from another product — does it
say which product, which channel, and which fact?"**

| reads as | verdict |
|---|---|
| product, channel (if relevant), fact — with no gloss | ✅ |
| fact only (`PauseEvent`, `CampaignWriteLease`) | ❌ underqualified — prefix the taxonomy path |
| a bare channel or medium word as subject (`AdsCredit…`) | ❌ "ads" is a medium, not a product |
| a vague composite (`ProAdsRail`) | ❌ name the fact, qualified |

## .how

1. find the ecosystem's product taxonomy, a repo-local brief where the org keeps one. none → this
   rule grades at nitpick; stop here
2. place the fact at the narrowest taxonomy node that still covers every reader
3. add the channel only if the fact is false for other channels
4. carry the same subject into the dao, the table, and the contract names, so a grep for the
   subject finds every layer
5. operations inside the bounded context may drop the prefix (`setCampaignWriteLease`); the
   persisted fact and any cross-service contract keep it

## .examples

### 👎 bad — scoped to the repo

```
AdsCreditLedger · AdsCreditEvent · ProAdsRail · PauseEvent · CampaignWriteLease · HillClimbStep
```

### 👍 good — qualified to the ecosystem

```
ProtoolsLeadgenCreditLedgerRecordOfTransactionEvent     spans channels → no channel
ProtoolsLeadgenPaymentTerms                             spans channels → no channel
ProtoolsLeadgenGoogleAdsCampaignWriteLease              google ads only → channel named
ProtoolsLeadgenGoogleAdsStopEvent
ProtoolsLeadgenGoogleAdsHillClimbStep
```

## .enforcement

- where a product taxonomy is declared: a persisted domain object, table, or cross-service contract
  named without the ecosystem subject = **blocker**
- where none is declared: the same = **nitpick**
- a medium word (`ads`, `data`, `account`) as the whole subject = **blocker**
- a channel named on a fact that spans channels = **nitpick**

## .see also

- `rule.forbid.empty-qualifiers-in-names` — the bound: a prefix must narrow the set, or it is empty
- `define.software-domain-taxonomy` (architect) — the kind of software; not a product taxonomy, so
  it supplies no subject path
- `rule.require.ubiqlang` (mechanic) — one word per concept
- `rule.require.names-clustered-by-category-prefix` — the category that follows the subject
