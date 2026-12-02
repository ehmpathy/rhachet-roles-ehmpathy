# F13 — which purge causes the verb predicts

- **fork**: predict each `.modules.yaml` field the vision names (`storeDir`, `layoutVersion`, `nodeLinker`, `virtualStoreDir`) · or predict the ones the verb can read a target for, and lean on pnpm's own no-tty abort for the rest
- **taken**: five predicates, each against a target the verb can read with no pnpm call:
  - `storeDir` vs the asked store (store move)
  - `packageManager` major vs `pnpm --version` major, as the proxy for a `layoutVersion` move (the verb cannot read pnpm's target layout version)
  - `nodeLinker` vs `.npmrc` `node-linker=`, then `pnpm-workspace.yaml` `nodeLinker:`, else `isolated`
  - `virtualStoreDir` vs `.npmrc` `virtual-store-dir=`, then `pnpm-workspace.yaml` `virtualStoreDir:`, else `node_modules/.pnpm`. pnpm records the field against `node_modules` (`.pnpm`) and reads the config against the tree root; the verb compares both as absolute paths
  - `node_modules` with no `.modules.yaml` (unreadable, case d4)
- **not predicted**: a `layoutVersion` move inside one pnpm major. the backstop: with no consent the purge confirm stays on, so pnpm 10 aborts with `ERR_PNPM_ABORTED_REMOVE_MODULES_DIR*`, and the verb renders that abort as the same consent refusal ([case31]). on pnpm v11 (#10634) that backstop is gone for a plain `node_modules`; a pin to v11 also trips the major-move predicate, which refuses first
- **evidence**: a real rehearse proved a store move forces a purge on pnpm 10.24.0 (`Recreating …/node_modules`); `[case34]` t1 proves it in ci. the recorded `virtualStoreDir: .pnpm` form was read off this tree's real `.modules.yaml`. the major, node-linker, and virtual store predicates rest on pnpm's docs and issues, not a real run
- **rework**: clean. each predicate is one block in `predict_purge`
- **confidence**: 75%. a layout move within one major slips to the backstop, which v11 removes
- **where**: `git.package.install.sh` · `predict_purge`, `refuse_pnpm_fault`
