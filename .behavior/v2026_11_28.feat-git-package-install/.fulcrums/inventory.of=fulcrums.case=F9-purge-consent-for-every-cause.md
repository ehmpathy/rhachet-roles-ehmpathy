# F9 — consent for every purge, not only a pnpm store move

- **fork**: (a) as the task reads: the purge confirm always off, `--purge allow` gates only a pnpm store move · (b) the verb predicts any purge from `node_modules/.modules.yaml` against the target config, refuses it without `--purge allow`, and sets the purge confirm off only under that consent
- **taken**: (b). under (a), a purge from any other cause lands with no consent: a pnpm upgrade that moves `layoutVersion`, a `nodeLinker` or `virtualStoreDir` change. #1388 owns the node and pnpm pins, so a pnpm move into this repo is near, not hypothetical
- **why predict, not trust pnpm to abort**: pnpm#10634 (merged 2026-11-19, pnpm v11 only) purges a plain `node_modules` with no tty and no prompt. pnpm 10.24.0 still aborts, but the first pin to v11 removes that backstop; only the verb's own check survives the upgrade
- **evidence**: `node_modules/.modules.yaml` here records `layoutVersion: 5` (:1586), `nodeLinker: isolated` (:1587), `storeDir` (:1701), `virtualStoreDir: .pnpm` (:1702). that each change forces a purge, and whether 10.24.0 carries #10634, are unverified: execution checks both against pnpm 10.24.0
- **what the rehearse adds**: a purge the check failed to predict shows in the rehearse as a purge in the copy, and is refused there ([i3])
- **rework**: clean. one predicate and one env branch inside the verb
- **confidence**: 60%. the proven mod may already gate more than the store move; its clamps would show it
- **not a pushback**: the read behind it (which fields force a purge) is not yet verified, so the task's design is not overturned here; the pr says which it shipped and why
- **where**: dimensions [i1], [i4] · case=2 [t0] · o3, o17
- **verdict**: settled by the director (S1). the widen to every purge cause stands; which `.modules.yaml` fields trigger a purge is still verified at execution
