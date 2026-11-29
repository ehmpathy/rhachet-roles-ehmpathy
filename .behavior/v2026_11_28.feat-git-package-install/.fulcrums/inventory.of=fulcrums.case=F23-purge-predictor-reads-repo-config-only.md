# F23 — which config the purge predictor reads

- **fork**: read `node-linker` and `virtual-store-dir` from the repo's `.npmrc` and `pnpm-workspace.yaml` · or ask pnpm itself (`pnpm config get`), which layers user rc, global rc, env, and `package.json#pnpm`
- **taken**: the repo files. they are where a tree declares its layout, and they read with no pnpm call, so the stub-driven clamps stay hermetic. a layout config in a user or global rc makes a tree install differently per machine, which the verb does not aim to serve
- **the assumption, declared**: a tree's layout config lives in its own `.npmrc` or `pnpm-workspace.yaml`. a break shows two ways, both caught: a false prediction (a move pnpm would not make) only asks for `--purge allow`; a missed prediction meets pnpm's own purge, which refuses as `purge-unconsented` under no consent ([case31])
- **rework**: clean. `get_pnpm_config` is the one reader; a swap to `pnpm config get` touches it alone
- **confidence**: 75%. a tree that sets `node-linker` in `package.json#pnpm` reads as the default
- **where**: `git.package.install.sh` · `get_pnpm_config`
