# philosophy.contracts-insulate-complexity.purpose=simplicity

## .the stance

a contract exists to make its caller's world smaller. insulate the internal complexity as far as it will go, so the caller thinks in one idea where the producer thinks in fifty.

## .why

- a caller pays for every concept that crosses: to learn it, to handle it, to keep up with its changes. a concept that stays inside costs the caller zero
- complexity that is hidden once is hidden for every caller. complexity that crosses is paid once per caller, per read
- the measure of an abstraction is what it lets a reader not know (parnas: a module hides a design decision; ousterhout: a deep module has a small interface over a large body)

## .the test

*what must a caller know to use this correctly, and what must it know that the producer could have known for it?* each item in the second list is complexity the contract failed to insulate.

## .what it asks of a contract

- one question answered whole, in the domain's words, never a kit of parts to assemble
- defaults for the common case; no knob whose right value the producer already knows
- errors in the caller's terms: what went wrong for *them*, and the fix
- no field, flag, or parameter that exposes how the answer was made

## .the rules that enforce it

`rule.forbid.shallow-contracts` · `rule.forbid.leaky-abstractions` · `rule.forbid.internal-mechanics-in-cross-service-contracts` · `rule.forbid.unproven-contract-surface` · `rule.forbid.decode-friction-in-orchestrators`

## .its bound

maximal insulation is not maximal concealment. a fact the caller needs to decide must cross, whole and true (`rule.forbid.thin-notifications`). hide the mechanics; never hide the domain.

## .see also

- `philosophy.contracts-insulate-complexity` — the catalog of the three purposes
- `philosophy.abstraction-creates-precision` (domain.abstractions)
