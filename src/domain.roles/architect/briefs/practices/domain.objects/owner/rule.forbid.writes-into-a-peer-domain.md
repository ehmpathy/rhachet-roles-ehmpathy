# rule.forbid.writes-into-a-peer-domain

## .what

a component never writes its output into a peer's store, and a peer never keeps a table of
another component's facts, except the read-only, event-fed copy that
`rule.require.one-writer-per-resource` allows. `rule.forbid.command-messages` bans the same write
past the owner's contract. when a fact is needed, the needer asks its source of truth, at the
moment of need. when a peer must act, the owner decides: either the owner reacts to the peer's
event, or the peer calls the owner's endpoint and the owner's own policy decides, and may refuse.

a reaction to a past event acts on the event's payload (`rule.require.self-contained-facts`,
`rule.forbid.thin-notifications`). a decision on the current state of a scarce or mutable
resource another of our services owns reads the owner at that moment (`rule.require.read-the-owner-at-decision-time`).

## .the forbidden shapes

| 👎 forbidden | 👍 instead |
|---|---|
| wave reports writes a nightly `RentalPriceEstimate` table into svc-rentals | svc-rentals asks wave reports for the price when a rental opens |
| wave reports sets each rental's price in svc-rentals after the rental opens | the same: the reader asks the source |
| a consumer syncs a peer's records into its own db "for speed" | read the source when needed; cure a slow source at the source |
| a cron in service A that upserts rows in service B's db | service B decides: it reacts to A's event, or A calls B's endpoint and B's own policy decides (B may refuse), or B pulls on its own schedule |
| an "estimate", "snapshot", or "cache" table of an intra-org fact | none. intra-org, there is one home |

## .why

- a write into a peer is a second writer of the peer's fact; the peer no longer owns it
- a table of another component's facts is a copy with no owner, and it drifts
- the source of truth is one call away, and intra-org we control its uptime

## .not a copy

a value a component stamps on its **own** object, from a read of the source at the moment it
needs it, is that component's own fact, not a copy: svc-rentals' official price on a rental (stamped
at open) and its settled price on the rental (set once the rental closes) are two prices svc-rentals
originates. the test: does the value record a commitment or event of the stamper's own object?
yes → its fact. no, it just restates the source's current value → a copy.

a measured case (a worked example; names illustrative): the settled price was called "a copy of the wave report's fact" and proposed for
removal. the two are different prices, and svc-rentals originates the price downstream.

## .the one exception

an extra-org fact (a vendor feed, a bank webhook) is buffered at the edge by the component that
faces the vendor, and never leaves it (`catalog.of=contract-boundary.kind=control`).

## .enforcement

- a component that writes into a peer's store, directly or via a push contract = **blocker**
- a table that keeps another intra-org component's facts, fed by any path but the owner's facts,
  or decided from = **blocker**

## .see also

- `rule.forbid.command-messages` (domain.events) — the house parent: no write past the owner's contract
- `rule.require.one-writer-per-resource` (domain.events) — the read-only, event-fed copy
- `catalog.of=contract-boundary.kind=control`
- `rule.forbid.mirrors-of-intra-org-resources`
- `philosophy.composable-isolated-lowtrust-contract-components.[philosophy].md` — the three ways across

---

written by human + beaver 🦫
