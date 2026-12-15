# F2 — `rhachet` gets no `peerDependencies` entry in this route

## .the fork

`dist/domain.roles/getRoleRegistry.js` and every `get*Role.js` require `rhachet` at runtime, and `rhachet` sits in devDependencies only — the same class of gap as openrouter.

- **declare it a peer** (as bhrain/bhuild do) — honest manifest
- **leave it host-supplied** — every consumer that runs `rhachet roles link` has rhachet by definition

## .taken, why

leave it host-supplied in this route; the clamp of case=4 names `rhachet` as the one allowed host package, with the reason in the clamp.

- no consumer can reach this package's code without rhachet: rhachet is the program that loads it
- a peer range is a new failure mode: npm ≥7 refuses an install (ERESOLVE) when a consumer's rhachet pin falls outside it, and the true minimum version this package needs is not known — a guessed floor could break consumers that link today
- a hard dependency is worse: a second rhachet copy breaks identity checks between the host and the registry this package returns

## .the apparent tension with F1

F1 makes the brain packages hard dependencies, and each brain package peers on `rhachet >=1.21.4` (pnpm-lock.yaml:4669-4688) — so F1 does add a rhachet floor to the consumer graph, the very risk this entry declines.

the two differ in who measured the floor: `>=1.21.4` is the brain authors' own, and it sits far below what this package already needs at runtime (the current build calls the `rhachet/keyrack` subpath — `dist/domain.operations/guardBorder/getOneGuardBorderBrainCreds.js:4`). a consumer old enough to trip `>=1.21.4` could not run this package anyway. a floor this route would write itself has no measurement behind it. so F1 accepts a floor that adds no new exclusion; F2 declines one that might.

## .rework

clean — add one `peerDependencies` entry once the floor version is measured.

## .confidence — 70%, why not higher

a reviewer may judge the manifest-honesty gain worth a measured floor now; the measure would cost a bisect over rhachet releases.
