# F14 — the verb boots as `ref`, not `say`

- **fork**: list `git.package.install.sh` under `say` (its header in every boot) · or under `ref` (named, read on demand)
- **taken**: `ref`, beside `set.package.install`. the hook names the verb at the moment of need (a raw `pnpm install`), so the clone meets it without a boot line; the mechanic boot sits at 92% of its 30k budget
- **rework**: clean. one line moves within `boot.yml`
- **confidence**: 80%. a clone that never types `pnpm install` would not learn the verb exists; that clone does not need it
- **where**: `src/domain.roles/mechanic/boot.yml`
