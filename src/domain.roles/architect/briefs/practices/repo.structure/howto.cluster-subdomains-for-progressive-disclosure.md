# howto.cluster-subdomains-for-progressive-disclosure

## .what

the moves that turn a flat list of subdomains into a nested treestruct, clustered by cluster noun
(the noun a whole subtree is about), ordered by dependency.

## .the moves

### 1. list every subdomain and what it is about

one line each, in the domain's words. "allowance = how much more a surfer may owe now."

### 2. underline the noun each line is about

the noun after "about" is the cluster candidate. allowance is about **fees**. the cancel is about
**lessons** (whether each runs). the roster is about **surfers**.

### 3. group by noun

each noun with two or more subdomains becomes a root cluster. a noun with one subdomain either
joins the nearest noun it serves, or stands alone if the expert names it on its own.

aim for 3–6 root clusters. more → a noun is too narrow; fewer → a noun is too vague.

### 4. rename each cluster and facet with the domain's word, then vet it

replace code-concern names with domain nouns:

| code concern | domain noun, by what it covers |
|---|---|
| observability | alarm (how a fault reaches the front desk) |
| performance | tally (what the lessons returned for the fees) |
| operation, utils | the noun the operation acts on |
| budget | avoid where a platform budget exists; name the act (allowance, allocation) |

run each name through `rule.require.term-collision-check`.

### 5. draw the imports between clusters, then order

list each cross-cluster import. order the root clusters so every import points up the list.

- a pair of clusters that import each other → one facet sits in the wrong cluster. move it to the
  cluster whose noun it is about; recheck
- a facet every cluster imports → a cross-cut. name it for the act, list it last, and let it import
  no cluster

### 6. read the result top-down

level 1 alone should tell the domain's story. if it reads as a list of mechanisms, return to move 2.

## .the worked case — a surf school

before: flat, cut by tier; `allowance/` in tier 2, `cancel/` in tier 4, deposits in tier 1 — facets
of one surfer's fees and lessons scattered across three cuts, with `observability/` and
`performance/` named for code concerns.

after:

```
src/domain.operations/
├── surfer/         roster/, waiver/, payment-source/
├── fee/            tally/, deposit/, allowance/
├── lesson/         cancel/, reservation/, status/
├── season/         the weekly retune
└── alarm/          cross-cut
```

imports: season → lesson → fee → surfer; alarm ← all. no cycle. the cancel moved under
`lesson/` because it decides whether a lesson runs — the noun it is about.

## .see also

- `rule.require.subdomains-clustered-by-primary-noun` — the target shape
- `rule.forbid.flat-interwoven-subdomains` — the smells this cures
- `howto.dimensional-decomposition` (architect) — when a noun's facets span axes
