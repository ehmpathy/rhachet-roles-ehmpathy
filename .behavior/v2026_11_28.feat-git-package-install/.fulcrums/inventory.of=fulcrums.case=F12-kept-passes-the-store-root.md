# F12 — `--store kept` passes the linked store back to pnpm, its `/v<N>` cut off

- **fork**: (a) pass no `--store-dir`, trust pnpm's config to land on the linked store · (b) pass `storeDir` from `.modules.yaml` as recorded · (c) pass it with pnpm's `/v<N>` suffix cut off
- **taken**: (c). under (a), a tree born on `.temp/pnpm.store` would be moved back to pnpm's default on the bare call: a purge, against F10. (b) risks `…/store/v10/v10` if pnpm appends its version to whatever it is given
- **evidence**: a real `--mode apply` on this tree (pnpm 10.24.0) passed `--store-dir /home/camper/.local/share/pnpm/store`, logged `Already up to date`, and left `storeDir: /home/camper/.local/share/pnpm/store/v10` in `.modules.yaml`: pnpm appends the suffix itself
- **rework**: clean. one transformer, `as_store_root`
- **confidence**: 95%. a pnpm major that changes its store version (v10 → v11) moves the store anyway; the major-move predicate refuses that without consent
- **where**: `git.package.install.sh` · `as_store_root`, `read_tree`
- **verdict**: settled by the real run above
