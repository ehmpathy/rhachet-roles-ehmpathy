# tldr

## severity: blocker

each bounded context names its domain objects in its own native words, and translates at its
boundary, inside. a pro in svc-protools is a `provider` (`ProtoolsNearbyLeadsSubscription.providerUuid`);
the same person in svc-ads-online-search is an `Advertiser`. both names are right, each in its
own context. one `as*` transformer at the boundary translates; no name on either side carries the
other side's word. "pro" is the wisher's prose word for the human, never a code noun here.

---
---
---

# deets

## .two tiers of vocabulary

| tier | scope | examples |
|---|---|---|
| house grammar | every context, one word each | verbs `get set gen del as is`; articles `of by per in at since among except`; sense words `expected` / `detected`, `latest` |
| domain nouns | one bounded context | `provider` (svc-protools: `ProtoolsNearbyLeadsSubscription.providerUuid`, `src/domain/objects/ProtoolsNearbyLeadsSubscription.ts:22`; svc-jobs: `forProvider: { providerUuid }`, `src/contract/commands/publishProviderAdsInvoice.ts:48`), `Advertiser` (svc-ads-online-search: `src/domain/objects/persisted/Advertiser.ts:50`) |

the synonym rules bind each tier at its own scope:
- house grammar: one word across all contexts (`rule.forbid.mixed-synonym-families`)
- domain nouns: one word within a context (`rule.forbid.term.addition.synonym`). two contexts
  with two native names for one real-world object is translation, never a synonym defect

## .the boundary

- the translation lives in one named transformer at the edge where the call crosses:
  `asAdvertiser({ of: { provider } })` in svc-ads-online-search's svc-protools client, never a
  field rename spread across ops
- a cross-service contract speaks the callee's native words (the callee owns its contract)
- prose that spans contexts names the context with the word: "the provider (an `Advertiser` in
  svc-ads-online-search)"

## .the test

for each name, ask: which context owns this name? is each noun in it that context's native word?

## .why

- a context's words are its domain experts' words (`def.domain-discovery`). to replace them with
  a neighbor's words imposes a foreign map on a territory that already has names
- one global noun for all contexts forces renames of correct prod code to fit one author's taste
- a translation in one place is auditable; a translation smeared across names is a pidgin
  (`rule.forbid.pidgin-terms`)

## .examples

### 👎 bad

```
svc-ads-online-search: getOneProviderEnableRefusal, setCampaignsPaused({ of: { provider } })
call it "rename debt" that svc-ads-online-search says Advertiser
```

### 👍 good

```
svc-ads-online-search: getOneAdvertiserEnableRefusal, setCampaignsPaused({ of: { advertiser } })
svc-protools:          getOneCreditLease({ of: { provider } })
boundary:              asAdvertiser({ of: { provider } }), in svc-ads-online-search's svc-protools client
```

the names in the good block are illustrative shapes. blueprint 3.3.1 names the svc-protools
argument `pro`, a word svc-protools code does not use (`proUuid`: no match in `ahbode/svc-protools`);
the whole-set rename is parked (F44).

## .enforcement

- a domain noun from another context inside a context's name = **blocker** (`rule.forbid.pidgin-terms`)
- a native domain noun called a synonym or rename debt because another context names the same
  real-world object differently = **blocker**
- a translation with no single home at the boundary = **nitpick**

## .citations

> "absolutely not. Advertiser is the term from the subdomain of ads-online-search"
> "a pro = an advertiser for gads. bounded contexts should use their native terms and translate at boundaries internally. but speak in native terms"

source: the wisher, 2026-10-22, gads route (F42)

## .see also

- `rule.forbid.pidgin-terms`
- `rule.require.bounded-contexts` (mechanic)
- `rule.require.ubiqlang` (mechanic): one word per concept, scoped to one bounded context
- `rule.forbid.term.addition.synonym`: scoped to one context
- `rule.forbid.mixed-synonym-families`: house grammar, all contexts

---

written by human + beaver 🦫