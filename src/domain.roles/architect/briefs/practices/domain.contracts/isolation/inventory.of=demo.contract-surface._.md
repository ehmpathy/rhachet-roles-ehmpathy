# inventory.of=demo.contract-surface._

good and bad demos of contract surface, one case per file. each pairs a 👎 shape with the 👍
shape that replaces it, and names the law it demonstrates. each case speaks in a neutral surf
school; its `.seen in` section states the kind of incident it came from, in generic terms.

## .the walk

a surface is walked on three axes (`howto.dimensional-decomposition`). each axis is a small closed set.

| axis | discriminator | values |
|---|---|---|
| **grain** | the scale of the component whose surface it is | function · subdomain · service |
| **way** | how a fact crosses the surface | read (ask the owner at decision time) · write (act on the owner, or into its store) · copy (keep a second home) · ref (keep a pointer the owner resolves) |
| **leak** | what crosses beyond the proven fact | out (the producer's mechanics) · in (the consumer's algorithm) · derived (a flag or view of a fact) · none |

the axes are orthogonal: any way occurs at any grain, and any leak rides any way. a copy of an
extra-org fact is the one honest copy (`define.control-boundary`); it stays inside, so it never
sits on a surface.

## .the cells

12 grain × way lines, 4 leaks each: 48 cells. `👎` = a bad demo, `👍` = the honest form demoed,
`gap` = valid, no demo, `forbidden` = never allowed, `impossible` = cannot occur at the grain.

| grain · way | out | in | derived | none |
|---|---|---|---|---|
| function · read | 👎 [8] | gap | gap | 👍 [8] |
| function · write | impossible (d) | impossible (d) | impossible (d) | impossible (d) |
| function · copy | impossible (c) | impossible (c) | impossible (c) | impossible (c) |
| function · ref | gap | gap | gap | gap |
| subdomain · read | 👎 [6] | gap | gap | 👍 [6] |
| subdomain · write | gap | gap | gap | gap |
| subdomain · copy | gap | gap | gap | gap |
| subdomain · ref | gap | gap | gap | gap |
| service · read | 👎 [3] | 👎 [1] | 👎 [1] | 👍 [1] [2] [3] |
| service · write | 👎 [2] | forbidden (a) | forbidden (a) | gap |
| service · copy | 👎 [7] | forbidden (b) | forbidden (b) | 👎 [4] [5] |
| service · ref | gap | gap | gap | 👍 [5] |

- (a) a write into a peer's store is banned whatever it carries: `rule.forbid.writes-into-a-peer-domain`
- (b) a mirror of an intra-org fact is banned whatever its shape: `rule.forbid.mirrors-of-intra-org-resources`
- (c) a function keeps no fact between calls; a kept copy is a store, seen at subdomain or service grain
- (d) a function's contract is its input and output; a write is a call to a peer, seen at service grain

## .the gaps

- service · write · none: the honest write is a command the owner exposes (a grant, a return). no demo yet
- in-leak and derived-view at function and subdomain grain: same laws as service · read, no intra-repo demo
- ref at every grain but service · none: a ref that names mechanics, or a ref where a value serves
- subdomain · write, copy: the service laws apply intra-repo; not walked
- grains not walked: file (an operation exported "in case") and org (a product that reads another product's tables)

## .the cases

| case | grain | way | leak | 👎 | 👍 |
|---|---|---|---|---|---|
| [1](rule.forbid.consumer-shaped-contracts.demo=membership-derived-from-the-commitment.md) | service | read | in, derived | `getOneSkillGroup` + `getAllGroupMembers` (then `isLessonStudent`) from svc-surfers | no new contract: the lesson credit read answers membership (a live credit, or `notRequired` for walk-in terms) |
| [2](../domain.objects/owner/rule.forbid.writes-into-a-peer-domain.demo=read-the-owner-at-decision-time.md) | service | write → read | out | wave reports push a nightly price table into svc-rentals | svc-rentals asks wave reports for the price when a rental opens |
| [3](rule.forbid.internal-mechanics-in-cross-service-contracts.demo=answer-not-internal-mechanics.md) | service | read | out | `getAllBuoyGapHours` | `getOneSwellForDay → { height, asOf, + whether it can still change }` |
| [4](../domain.objects/owner/rule.forbid.mirrors-of-intra-org-resources.demo=no-mirror-of-an-intra-org-fact.md) | service | copy | none | a local mirror of svc-lessons' board leases | read the lease from svc-lessons when needed |
| [5](rule.require.root-facts-across-durable-boundaries.demo=ref-not-the-secret.md) | service | copy → ref | none | svc-rentals stores the card details | svc-rentals keeps a ref svc-payments resolves |
| [6](rule.require.hermetic-subdomains.demo=hermetic-subdomain-export.md) | subdomain | read | out | a peer subdomain imports a deep transformer | the subdomain exposes one operation; the transformer stays private |
| [7](rule.forbid.unproven-contract-surface.demo=extra-org-buffer-stays-in.md) | service | copy (extra-org) | out | the vendor replica exposed to peers | the replica stays inside the component that faces the vendor |
| [8](rule.forbid.unproven-contract-surface.demo=parameter-needs-a-proof.md) | function | read | out | a parameter that names how the function computes | a parameter that names what the caller wants |

## .see also

- `philosophy.composable-isolated-lowtrust-contract-components.[philosophy].md`
- `howto.audit-a-contract-surface`
- `howto.dimensional-decomposition` (architect): the walk method

---

written by human + beaver 🦫
