# howto.audit-a-contract-surface

## .what

a procedure to audit a component's contract surface — a design, a service, a subdomain — and
cut every concept without a proof.

## .steps

1. **list the secrets.** for each component in scope, write what it keeps: its data, its vendor
   mechanics, its algorithms, its policies
2. **list the surface.** every endpoint, every field of every request and response, every export
   reached by a peer subdomain, every write into another store, every table of another
   component's facts
3. **classify each item by way across:** read, write, or copy (`philosophy.composable-isolated-lowtrust-contract-components`)
   - a copy of an intra-org fact → cut, unless it is read-only, fed only by the owner's facts, and
     never decided from (`rule.forbid.mirrors-of-intra-org-resources`)
   - a write into a peer's store → cut; the reader asks the source
4. **for each read, ask whether.** could the consumer meet its requirement from its own data? if
   so, cut
5. **write the proof** for what survives: "without exactly this, the consumer cannot ___, and no
   smaller fact would do"
6. **shrink to the smallest fact.** a list or a rule's inputs → the owner's conclusion, as a named
   status (never a boolean, and only where the producer owns the rule:
   `rule.forbid.derived-views-across-durable-boundaries`, `.scope`); a record → a value
7. **check both leak directions.** does any field name the producer's mechanics (out)? does any
   parameter make sense to only one caller (in)?
8. **record** the final surface as the contract surface table
   (`rule.forbid.unproven-contract-surface`), and list each cut with its reason

## .the output

| contract | producer → consumer | way | proof | smallest? | verdict |
|---|---|---|---|---|---|

plus a cut list: each removed concept, and which step removed it.

## .see also

- `rule.require.hermetic-subdomains` · `rule.forbid.unproven-contract-surface`
- `catalog.of=example.contract-surface._.md` — the examples, set on the axes of the walk
- `philosophy.contracts-insulate-complexity.lesson=leakage` (domain.contracts) — why an audit is a measurement: find the leak, then bound it or close it
- `philosophy.contracts-insulate-complexity.lesson=creepage` (domain.contracts) — the two paths an audit walks: what is declared, and what a caller can observe
- `philosophy.contracts-insulate-complexity.lesson=heatwear` (domain.contracts) — why the audit repeats, and where first
