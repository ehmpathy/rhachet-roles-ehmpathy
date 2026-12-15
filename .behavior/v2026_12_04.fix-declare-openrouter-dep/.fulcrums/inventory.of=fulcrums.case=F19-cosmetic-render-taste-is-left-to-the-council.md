# F19 — cosmetic render taste is left to the council

## .the fork

the level-3 reviewer asks for three cosmetic changes to the failure renders of the test operations: the link failure shows an `expected … got 1` header over a raw `MalfunctionError` block, the registry fault ends in one sentence that joins two claims, and the `<version>` hint of the undeclared message lays out its fix branch beside peers.

options:

- **rework each render** — more edits, each a matter of taste, each a snapshot churn
- **leave them** — each render names the cause, the fix, and the raw output; none sends a maintainer after the wrong cause (the one that did is fixed)

## .taken, why

leave them. the correctness defect of the same report (a fix line that blamed the manifest with no module error) is repaired. the rest do not mislead, and no harm ships from a layout choice.

## .rework

clean — one edit per operation and a re-record of its snapshot.

## .confidence — 70%, why not higher

a reviewer may rule that a mixed error header reads as two classes at odds.

## .where

- `src/.test/asLinkFailureMessage.ts`
- `src/.test/asRegistryFaultError.ts`
- `src/.test/asRuntimeImportsUndeclaredMessage.ts`
