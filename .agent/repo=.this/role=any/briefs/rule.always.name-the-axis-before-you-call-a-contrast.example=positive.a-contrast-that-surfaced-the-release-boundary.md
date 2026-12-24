# rule.always.name-the-axis-before-you-call-a-contrast.example=positive.a-contrast-that-surfaced-the-release-boundary

a found case. 2026-12-14, `ehmpathy/rhachet-roles-ehmpathy`, branch `beav/feat-lift-the-ahbode-architect-and-mechanic-mods`. pointer up: `rule.always.name-the-axis-before-you-call-a-contrast`.

what it shows: a contrast between two briefs is a cue that a concept both lean on was never formalized. formalize the concept, and the contrast is gone.

## .the contrast

| brief | says |
|---|---|
| the proof-of-exposure invariant (architect, domain.contracts/isolation) | no concept is exposed without a written proof, at every grain: a parameter, a file's export, an endpoint |
| `philosophy.domain-as-a-garden` | decompose a domain into many small operations, and recompose them freely |

read side by side: a written proof per parameter would stop the free recomposition the other asks for.

## .the axis, named

both guard against one cost: a contract that consumers build on is costly to change. so the axis is whatever sets that cost. the house had a word for it: the **release boundary**.

## .the search

| what was found | where |
|---|---|
| the term, used to scope a rule | some thirty briefs: guarantees, locks, sagas, the constraint kinds |
| the term, defined | one sentence, inside a how-to for the itemization of guarantees |
| a brief of its own | none |
| two senses in use | "the two sides deploy apart" in one brief; "the two sides have separate owners" in another |

the concept decided at least five rules, and was formalized in none. that absence was the real discovery. the contrast was its symptom.

## .the concept, formalized

`catalog.of=contract-boundary.kind=release` (architect, domain.contracts/boundary):

- a release boundary is the line on a contract whose two sides release apart
- it is no yes or no: it carries a severity, set by whether we can list the consumers and migrate them
- four severities: the same release · our own service · our own app · another party

## .the contrast, read again

| the case | its severity | the proof owed | which brief spoke of it |
|---|---|---|---|
| a parameter inside one repo | the same release | the code: its caller is there | the garden |
| an endpoint for a peer service of ours | our own service | the list of its callers | neither, until now |
| a contract for our app, or for another party | our own app · another party | written, with citations | the proof invariant |

the two briefs never spoke of one case. each spoke of one end of a scale that neither had named.

## .what else it disambiguated

the same concept, once formalized, settled matters that had not been raised as contrasts:

- the two senses of the term became two severities of one scale
- two of our own services, deployed apart: across a release boundary, at a mild severity. before, one brief said inside and another said across
- an alias for a type that crosses to our app: owed by the severity, not by an expected variance
- a version suffix between two modules of one repo: ceremony that the severity does not owe

## .the pattern

1. two briefs reach opposite verdicts
2. name the cost each guards against
3. search for the concept that carries that cost
4. found, and formalized → they converge; cite it
5. found, in use, and **not** formalized → that is the discovery. give it a brief of its own, then read the contrast again
6. not found at all → a real contrast; it goes to a human

step 5 is the one this case shows. the first pass at this contrast skipped it: a new line was drawn by subdomain, which reconciled the pair and left the concept unformalized (`…example=negative.five-contrasts-reported-all-were-convergences`).
