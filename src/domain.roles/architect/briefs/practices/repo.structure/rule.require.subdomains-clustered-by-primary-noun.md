# tldr

## severity: blocker

cluster a bounded context's subdomains into a nested treestruct, by primary domain noun, so the
tree discloses the domain top-down: a few root clusters, each a noun the domain expert names, each
the home of the subdomains about that noun.

dependencies then point one way between peer clusters. the tree shows the order; no tier label
is needed.

---
---
---

# deets

## .what

```
src/domain.operations/
├── {noun A}/            what the domain knows about A          ← read first; depends on no peer
│   ├── {facet}/
│   └── {facet}/
├── {noun B}/            what the domain knows about B          ← depends on A only
│   └── {facet}/
├── {noun C}/            ...                                    ← depends on A, B
└── {cross-cut}/         one shared concern every cluster uses  ← depends on no cluster
```

- **root clusters** = the 3–6 primary nouns of the context, each a word the domain expert uses
- **facets** = what the context knows or does about that noun, nested under it
- **order** = root clusters listed in dependency order; each imports only clusters above it
- **cross-cuts** = at most one or two, named for the domain act (alarm), not the code concern
  (observability)

this rule is the context-level floor (blocker): a whole bounded context needs noun clusters.
upstream `rule.prefer.directory.subdomain-clusters` is the per-directory nudge (nitpick): one flat
directory that would read better as sorted subdomains.

## .why

- **progressive disclosure.** level 1 tells the whole story in a few nouns; level 2 tells each noun's
  facets; a reader stops at the depth they need
- **cohesion is visible.** all that concerns one noun sits in one subtree, so a change to that noun
  stays local
- **the direction is structural.** clusters in dependency order make a cycle show up as an import
  that points down the list — easy to spot, easy to forbid

## .the test

1. read only the root clusters. **do they tell the domain's story in the domain's nouns?**
2. pick any noun. **does one subtree contain all of it?**
3. pick any import between clusters. **does it point to a cluster listed above?**

any no → recompose.

## .examples

### 👎 bad — flat, cut by tier, mechanism words

```
src/domain.operations/
├── tier 4 — callers     cancel/, refund/, deployment/
├── tier 3 — lesson/
├── tier 2 — allowance/
├── tier 1 — facts       deposit/, fee/, performance/
└── tier 0 — sources     roster/, waiver/, observability/
```

### 👍 good — clustered by primary noun, ordered by dependency

```
src/domain.operations/
├── surfer/         the surfers the school teaches
│   ├── roster/       which exist, and whose
│   ├── waiver/       whether each one has signed
│   └── payment-source/   what pays for each surfer's lessons
├── fee/            what each surfer owes, and what it returns
│   ├── tally/        fee per lesson, owed vs lessons taught
│   ├── deposit/      fee paid ahead; the remainder refunded at close
│   └── allowance/    how much more a surfer may owe now
├── lesson/         whether each lesson runs
│   ├── cancel/       the per-surfer decision
│   ├── reservation/  one writer per surfer's slot
│   └── status/       the one write
├── season/         the weekly retune of each beach's lessons
└── alarm/          cross-cut: how a fault reaches the front desk
```

each noun sits under exactly one cluster: deposits under `fee/`, reservations under `lesson/`.
imports: season → lesson → fee → surfer; alarm ← all. no cycle.

## .enforcement

- a bounded context with more than ~6 subdomains and no noun clusters = **blocker**
- an import from a cluster to one listed below it = **blocker** (a cycle about to form)
- a root cluster named for a code concern where a domain noun exists = **nitpick**

## .see also

- `rule.forbid.flat-interwoven-subdomains` — the negative pair
- `howto.cluster-subdomains-for-progressive-disclosure` — the moves
- `rule.require.directory.by-primary-noun` (architect)
- `rule.prefer.directory.subdomain-clusters` (architect) — the per-directory nudge; this rule is the context-level floor
- `rule.require.term-collision-check` — vet each cluster name
- `rule.require.names-clustered-by-category-prefix` — the name twin: one prefix per cluster
