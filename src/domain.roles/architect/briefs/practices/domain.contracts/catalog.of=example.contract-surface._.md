# catalog.of=example.contract-surface._

## .what

the examples of contract surface, set on the axes they were walked on. each example is one case in one file, beside the rule it demonstrates, with its polarity in its name. each is invented, at a surf school.

## .the walk

a surface is walked on three axes (`howto.dimensional-decomposition`, domain.discovery). each axis is a small closed set.

| axis | discriminator | values |
|---|---|---|
| **grain** | the scale of the component whose surface it is | operation · subdomain · service |
| **way** | how a fact crosses the surface | read (ask the owner at decision time) · write (act on the owner, or into its storage) · copy (keep a second home) · ref (keep a pointer the owner reads by) |
| **leak** | what crosses beyond the proven fact | out (the producer's mechanics) · in (the consumer's algorithm) · derived (a flag or view of a fact) · none |

the axes are orthogonal: any way occurs at any grain, and any leak rides any way. a copy of an extra-org fact is the one sound copy (`catalog.of=contract-boundary.kind=control`, domain.contracts/boundary); it stays inside, so it never sits on a surface.

## .the cells

12 grain × way lines, 4 leaks each: 48 cells. `👎` = a negative example, `👍` = a positive example, `gap` = valid, no example, `forbidden` = never allowed, `impossible` = cannot occur at the grain.

| grain · way | out | in | derived | none |
|---|---|---|---|---|
| operation · read | 👎 [8] | gap | gap | 👍 [8] |
| operation · write | impossible (d) | impossible (d) | impossible (d) | impossible (d) |
| operation · copy | impossible (c) | impossible (c) | impossible (c) | impossible (c) |
| operation · ref | gap | gap | gap | gap |
| subdomain · read | 👎 [6] | gap | gap | 👍 [6] |
| subdomain · write | gap | gap | gap | gap |
| subdomain · copy | gap | gap | gap | gap |
| subdomain · ref | gap | gap | gap | gap |
| service · read | 👎 [3] | 👎 [1] | 👎 [1] | 👍 [1] [2] [3] |
| service · write | 👎 [2] | forbidden (a) | forbidden (a) | gap |
| service · copy | 👎 [7] | forbidden (b) | forbidden (b) | 👎 [4] [5] |
| service · ref | gap | gap | gap | 👍 [5] |

- (a) a write into a peer's storage is banned whatever it carries: `rule.forbid.writes-into-a-peer-domain` (domain.objects/owner)
- (b) a mirror of an intra-org fact is banned whatever its shape: `rule.forbid.mirrors-of-intra-org-resources` (domain.objects/owner)
- (c) an operation keeps no fact between calls; a kept copy is seen at subdomain or service grain
- (d) an operation's contract is its input and output; a write is a call to a peer, seen at service grain

## .the gaps

- service · write · none: the sound write is a domain operation the owner exposes (a grant, a return). no example
- in-leak and derived view at operation and subdomain grain: the same rules as service · read, no intra-repo example
- ref at every grain but service · none: a ref that names mechanics, or a ref where a value serves
- subdomain · write, copy: the service rules apply intra-repo; not walked
- grains not walked: file (an operation exported "in case") and org (a product that reads another product's tables)

## .the cases

each case's files sit beside its rule, as `<rule>.example=negative.<slug>.md` and `<rule>.example=positive.<slug>.md`.

| case | grain | way | leak | rule (dir) | 👎 negative | 👍 positive |
|---|---|---|---|---|---|---|
| 1 | service | read | in, derived | `rule.forbid.consumer-shaped-contracts` (structure) | `a-member-list-shaped-for-one-planner` · `a-role-flag-in-place-of-the-commitment` | `membership-read-from-the-commitment` |
| 2 | service | write → read | out | `rule.forbid.writes-into-a-peer-domain` (domain.objects/owner) | wave reports push a nightly price table into svc-rentals | svc-rentals asks wave reports for the price when a rental opens |
| 3 | service | read | out | `rule.forbid.internal-mechanics-in-cross-service-contracts` (structure) | `buoy-gap-hours-offered-to-a-peer` | `the-swell-for-a-day-as-a-domain-answer` |
| 4 | service | copy | none | `rule.forbid.mirrors-of-intra-org-resources` (domain.objects/owner) | a local mirror of svc-lessons' board leases | read the lease from svc-lessons when needed |
| 5 | service | copy → ref | none | `rule.require.root-facts-across-durable-boundaries` (structure) | `card-details-copied-into-a-rental` | `a-ref-to-the-payment-method` |
| 6 | subdomain | read | out | `rule.require.hermetic-subdomains` (isolation) | `a-peer-imports-a-deep-transformer` | `one-root-operation-per-subdomain` |
| 7 | service | copy (extra-org) | out | `rule.forbid.unproven-contract-surface` (isolation) | `a-vendor-replica-exposed-to-peers` | `a-vendor-replica-kept-inside` |
| 8 | operation | read | out | `rule.forbid.unproven-contract-surface` (isolation) | `a-parameter-that-names-the-mechanics` | `a-parameter-that-names-what-the-caller-wants` |

cases 2 and 4 are in one file each, beside their rules in `domain.objects/owner`, as `.demo=` files: not yet split by polarity.

two more examples sit outside the walk, since each is about whether a fact crosses, not about a surface's shape: `rule.always.ask-whether-before-who.example=*` (isolation) and `rule.require.receiver-owns-the-use-of-a-handoff.example=*` (isolation).

## .see also

- `philosophy.composable-isolated-lowtrust-contract-components.[philosophy].md`
- `howto.audit-a-contract-surface`
- `howto.dimensional-decomposition` (domain.discovery) — the walk method
