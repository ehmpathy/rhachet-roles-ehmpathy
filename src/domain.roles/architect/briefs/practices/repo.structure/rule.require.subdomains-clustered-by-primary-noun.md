# tldr

## severity: blocker

cluster a bounded context's subdomains into a nested treestruct, by cluster noun, so the
tree discloses the domain top-down: a few root clusters, each a noun the domain expert names, each
the home of the subdomains about that noun.

dependencies then point one way between peer clusters. the tree shows the order; no tier label
is needed.

**cluster noun** = the domain noun a whole subtree is about (`fee`, `lesson`). it is not the
*primary noun* of `rule.require.directory.by-primary-noun`, which is the first noun after the verb
in one filename and places one file.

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

- **root clusters** = the 3–6 cluster nouns of the context, each a word the domain expert uses
- **facets** = what the context knows or does about that noun, nested under it
- **order** = root clusters listed in dependency order; each imports only clusters above it
- **cross-cuts** = at most one or two, named for the domain act (alarm), not the code concern
  (observability). a cross-cut sits outside the order: it imports no cluster, and any cluster may
  import it

three house rules grade three grains, each at its own severity:

| rule | grain | severity |
|---|---|---|
| `rule.require.most-common-denominator` | where one operation lives | blocker |
| this rule | the root layout of a whole bounded context (~6+ subdomains) | blocker |
| `rule.prefer.directory.subdomain-clusters` | whether one flat directory reads better sorted | nitpick |

a flat context of task-specific operations breaks the first two at once; a single loose directory
inside a clustered context is only the third.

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
3. pick any import between clusters. **does it point to a cluster listed above, or to a cross-cut?**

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

### 👍 good — clustered by cluster noun, ordered by dependency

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
imports: season → lesson → fee → surfer; alarm ← all, and alarm imports no cluster. no cycle.

## .enforcement

- a bounded context with more than ~6 subdomains and no noun clusters = **blocker**
- an import from a cluster to a non-cross-cut cluster listed below it = **blocker** (a cycle about to form)
- a cross-cut that imports a cluster = **blocker** (it is no longer a cross-cut)
- a root cluster named for a code concern where a domain noun exists = **nitpick**

## .see also

- `rule.forbid.flat-interwoven-subdomains` — the negative pair
- `howto.cluster-subdomains-for-progressive-disclosure` — the moves
- `rule.require.directory.by-primary-noun` (architect) — the file-grain placement, by the filename's primary noun
- `rule.prefer.directory.subdomain-clusters` (architect) — the per-directory nudge; this rule is the context-level floor
- `rule.require.most-common-denominator` (architect) — the per-operation placement
- `rule.require.term-collision-check` — review each cluster name
- `rule.require.names-clustered-by-category-prefix` — the name twin: one prefix per cluster
