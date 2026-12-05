# F1 — brain packages go in `dependencies`, not `peerDependencies`

## .the fork

- **dependencies** — the package brings `rhachet-brains-openrouter` and `rhachet-brains-xai` itself. every package manager installs them
- **peerDependencies** — the org convention: `rhachet-roles-bhrain` and `rhachet-roles-bhuild` peer on openrouter (`>=0.1.3`) and xai (pnpm-lock.yaml:4690-4708). the consumer supplies them; npm ≥7 and pnpm (auto-install-peers) install them by default
- **load only where optional** — the wish's second named cure: move the `require` inside `getAllGuardBorderBrainAtoms` / `getAllBrainAtoms`, so main loads without the brains and only a brain call needs them

## .taken, why

dependencies.

- **the brains are not optional, and lazy-load would turn a loud failure into a quiet one.** `guardBorder.onWebfetch` is the border guard on fetched content, and it reports a block only through `process.exit(2)` (`src/contract/cli/guardBorder.onWebfetch.ts:127-130`). with the brain packages absent and lazy-loaded, `roles link` would pass, then each WebFetch would throw into the malfunction frame (lines 152-161), rethrow, and exit 1 — so no block verdict ever reaches the clone. a loud install failure would become a guard that never fires. the librarian brain skills would fail too, at their first call
- the brain choice is this package's private decision. `getAllGuardBorderBrainAtoms` fixes the slug list inside src; a consumer cannot pick a different brain, so there is no version for a consumer to own
- a peer relies on the package manager's auto-install behavior. yarn classic, and pnpm with `auto-install-peers=false`, skip it and reproduce today's crash
- each brain package peers on `rhachet` (`>=1.21.4`), so a hard dependency on the brain still shares the consumer's single rhachet copy

## .rework

clean — move two lines from `dependencies` to `peerDependencies` in package.json. no caller changes.

## .confidence — 75%, why not higher

the org convention points the other way, and a reviewer may weigh consistency with bhrain/bhuild above the auto-install risk.

## .where

`package.json` dependencies block; `src/domain.operations/guardBorder/getAllGuardBorderBrainAtoms.ts`; `src/domain.operations/brain/getAllBrainAtoms.ts`.
