# review 1: `architect/domain.contracts`, lifted vs extant

read in full: every `define.*`, `howto.*`, `rule.*` brief of the set, the philosophy's `.min`, the head of the demo inventory. not read: the 9 demo files, the philosophy's long form. extant briefs compared from their booted `.min` forms, not re-read in full.

## .what the set says

one thesis: a component is defined by what it keeps inside, so a concept crosses a boundary only with a written proof that it must. three families hang from it:

| family | briefs |
|---|---|
| **whether a fact crosses** | `philosophy.composable-isolated-lowtrust-contract-components` · `define.invariant.contract.surface-implies-proof` · `rule.require.hermetic-subdomains` · `rule.forbid.unproven-contract-surface` · `rule.always.ask-whether-before-who` · `howto.audit-a-contract-surface` |
| **what form it takes** | `define.invariant.boundary.carries-root-facts` · the depth-1 pair (boolean flags / enums and facts) · the depth-3 pair (derived views / root facts) · `rule.forbid.internal-mechanics-in-cross-service-contracts` · `rule.forbid.consumer-shaped-contracts` |
| **who keeps what after a handoff** | `define.invariant.boundary.carries-commitments-only` · `rule.require.receiver-owns-the-use-of-a-handoff` · `rule.require.lessee-owns-the-use-of-a-lease` · `rule.require.risk-bearer-owns-the-estimate` · `define.deriver-and-officiator` · `define.control-boundary` |

## .converges with the house

| lifted | extant | read |
|---|---|---|
| `rule.forbid.internal-mechanics-in-cross-service-contracts` | `rule.forbid.leaky-abstractions` · `rule.require.narrow-contracts` | same law. the lifted one adds "a declared field shaped by mechanics" and already cites both |
| `rule.forbid.consumer-shaped-contracts` | `rule.forbid.shallow-contracts` · consumer-decides (domain.events) | complements: shallow bans a knob every caller sets alike; this bans a knob one caller alone understands |
| depth-1 pair | `rule.require.precise-constructs` · `rule.forbid.illegal-values-constructible` | same direction; the lifted pair binds the durable boundary, the extant pair the type |
| the pii bound in depth 3 | `rule.forbid.pii-egress` | agrees, and defers to it |
| the "owner's materialization" bound in depth 3 | `rule.require.materialized-entities` · `rule.require.one-writer-per-resource` | agrees, and defers to them |
| `rule.require.hermetic-subdomains`, "lift or expose" | `rule.forbid.misplaced-operations` | reconciled inside the brief, with a tie-breaker |

a prior pass already added a see-also to the extant twin in most briefs. those citations stand.

## .contrasts — each wants a rule from the commander

| # | the contrast | the two sides | my read |
|---|---|---|---|
| C1 | **smallest fact vs root fact** — a contradiction inside the set | `hermetic-subdomains`, `unproven-contract-surface`, and the audit's step 6 say: shrink what crosses to the smallest fact, "a list → a yes/no; inputs → a decision". the depth-3 pair says: "if it was computed, it does not cross"; send the root facts, and a boolean never crosses | both cannot be followed for one field. a yes/no is a boolean; a decision is a derivation. needs one tie-breaker: likely "smallest **root** fact", with the yes/no examples cut |
| C2 | **domain answer vs root fact** | `internal-mechanics`: the producer computes "can the height still change?" and exposes that answer. depth 3: a computed value never crosses | the same seam as C1, from the other side. the "owner's materialization" bound may cover it, and no brief says so |
| C3 | **read the owner vs carry the fact** | `define.control-boundary`: an intra-org decision reads the owner at that moment, fails fast when the owner is down, and never decides from a copy. the house: `rule.forbid.thin-notifications` (a fact carries what its reaction needs; a handler never calls the publisher back; "its outage stalls them all"), and async tasks that wait on peers' facts | the brief reconciles it in "two honest reads" (react from the payload; decide by a read). the house side does not know of that split: a handler that decides on a peer's current data is a blocker under one, required under the other. the rest of this family sits in set 2 |
| C4 | **proof per export vs recomposable pieces** | `surface-implies-proof` binds "every grain", down to one operation's parameters and one file's export, and says a concept opened for a consumer not yet here is "a cost with no payer". `philosophy.domain-as-a-garden`: decompose into reusable operations so the pieces are ready when a later composition needs them | they part on speculative exposure. a scope line would settle it: the garden inside one subdomain; the proof at subdomain and service boundaries |
| C5 | **one phrase, two philosophies** | the lifted philosophy's title and the garden's first line both say "low-trust contract components" | not a contradiction. two homes for one idea, with different stress (hermetic vs recomposable). owes a crossref brief or a merge |

## .the contrasts, read again in full: none is one

each brief named above was read again in its full form, with the house's own axis sought first (`rule.always.name-the-axis-before-you-call-a-contrast`).

| # | the axis | where it is written | left to do |
|---|---|---|---|
| C1 · C2 | who owns the rule that computes the value. the owner of the rule publishes its conclusion as a named status; anyone else sends the root facts | `rule.forbid.derived-views-across-durable-boundaries`, `.scope`; cited by the isolation briefs and the audit's step 6 | the axis sat under `.scope` as an exception while `.what`, the formula, and the test said "if it was computed, it does not cross". moved into all three |
| C3 | what the handler produces: a reaction to a past fact reads the payload; a decision on what is true now reads the owner | `define.control-boundary` ("two honest reads"), `rule.require.read-the-owner-at-decision-time` ("reaction vs decision"), `rule.forbid.thin-notifications` ("not a callback") | one seam, below |
| C4 | the release boundary. within one release the caller in the code is the proof; and the garden decomposes what a need already called for, it opens no surface ahead of one | `rule.forbid.unproven-contract-surface` ("the form of the proof"); `philosophy.domain-as-a-garden` ("each solution distills… from prior work") | none |
| C5 | none needed: the newer philosophy cites the garden twice and says how they relate ("minimum surface is what makes reuse possible") | `philosophy.composable-isolated-lowtrust-contract-components`, `.composable` | none |

the one seam, under C3: `rule.forbid.thin-notifications` says a handler that produces "an entity" reads the latest from the owner. the house also has a peer's read-only copy that is fed by the owner's facts, by key and version (`rule.forbid.order-dependent-consumers`, `define.control-boundary`). that copy is an entity set from a payload. the likely axis: a copy of the publisher's own fields is fed from the payload; an entity of the consumer's own, whose new value rests on what is true now, reads the owner. not yet written; it awaits the commander.

## .house rules the set breaks as it stands

| # | the break | where | cure |
|---|---|---|---|
| H1 | a specific case filed as its own rule | `rule.require.lessee-owns-the-use-of-a-lease` restates `receiver-owns-the-use-of-a-handoff` for one case | make it an `.example=positive.` of the general rule (`rule.forbid.shoehorned-briefs`, one case per example) |
| H2 | example files named `.demo=`, polarity undeclared | 9 files, plus `inventory.of=demo.*` | rename per `rule.require.examples-declare-their-polarity`; most pair a 👎 with a 👍 in one file, which also breaks one case per file |
| H3 | a coined term pair with no term file | `deriver` / `officiator` | `rule.require.persist-domain-term-evidence`; and the pair is asymmetric in shape and length (`rule.avoid.asymmetric-term-pairs`) |
| H4 | n=1 rules | `risk-bearer-owns-the-estimate` (the design of a price, with thresholds in its example) · `lessee-owns` · `deriver-and-officiator` each read as one deal generalized | check each for a second instance before it boots for every crew; else scope it as a lesson |
| H5 | banned terms in the prose | forms of four banned words across most briefs, and in one cited rule name | the write hook refuses any edit to these files until scrubbed; an earlier fulcrum chose to scrub current additions only |
| H6 | route vocabulary in an architect brief | `ask-whether-before-who` grades "a fulcrum or blueprint" | name the artifact in architect words, or move the conduct half to the driver role |
| H7 | two formats | `internal-mechanics` uses `# tldr / # deets`; the rest do not | pick one |
| H8 | an author footer on every brief | "written by human + beaver" | house briefs carry none |

## .the breaks, as settled

| # | settled as |
|---|---|
| H1 | `lessee-owns-the-use-of-a-lease` removed; its case is now a positive and a negative example of `receiver-owns-the-use-of-a-handoff` |
| H2 | the seven `.demo=` files of this set are split into seventeen `.example=negative.` / `.example=positive.` files, one case each; `inventory.of=demo.contract-surface._` is now `catalog.of=example.contract-surface._`. the two demos it cites in `domain.objects/owner` wait for set 2 |
| H3 | `deriver` / `officiator` sits in `domain.objects/owner`: moved to set 2 |
| H4 | `risk-bearer-owns-the-estimate` kept, with a note that it rests on one kind of deal; `lessee-owns` is gone (H1); `deriver-and-officiator` moves to set 2 |
| H5 | each brief rewritten in this pass is free of banned terms. briefs not rewritten still carry them, and one cited filename in `domain.objects/owner` carries one |
| H6 | `ask-whether-before-who` and the audit howto name "a design", never a route artifact |
| H7 | `internal-mechanics` recast into the `.what` / `.why` form of its peers |
| H8 | no author footer is left in `domain.contracts` |

## .per brief

| brief | verdict proposed |
|---|---|
| `philosophy.composable-isolated-lowtrust-contract-components` | keep; relate to the garden (C5); fix C1 at its source |
| `define.invariant.contract.surface-implies-proof` | keep; bound its grain (C4) |
| `rule.require.hermetic-subdomains` · `rule.forbid.unproven-contract-surface` | keep the pair; cut "yes/no" and "a decision" as the smaller fact (C1) |
| `howto.audit-a-contract-surface` | keep; rewrite step 6 (C1) |
| `rule.always.ask-whether-before-who` | keep; H6 |
| `define.invariant.boundary.carries-root-facts` · depth-1 pair · depth-3 pair | keep; say how a producer's own conclusion crosses (C2) |
| `rule.forbid.internal-mechanics-in-cross-service-contracts` | keep; C2, H7 |
| `rule.forbid.consumer-shaped-contracts` | keep as is |
| `define.invariant.boundary.carries-commitments-only` | keep |
| `rule.require.receiver-owns-the-use-of-a-handoff` | keep |
| `rule.require.lessee-owns-the-use-of-a-lease` | becomes an example of the rule above (H1) |
| `rule.require.risk-bearer-owns-the-estimate` | wait for a second instance (H4) |
| `define.deriver-and-officiator` | keep the concept; term review (H3, H4) |
| `define.control-boundary` | rule on C3 with set 2, then keep or rewrite |
| the 9 demos, the inventory | rename and split (H2) |

## .confidence

C1 and C2 are read from the lifted text and are firm. C3 to C5 compare against the house briefs' `.min` forms; the full forms may already carry a bound that softens them. H4 is a judgment from the prose alone: no source route was read to count instances.
