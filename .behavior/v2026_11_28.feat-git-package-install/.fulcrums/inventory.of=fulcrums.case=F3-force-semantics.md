# F3 — what `--force` does

- **fork**: `--force` passes pnpm's `--force` (refetch, relink all) · or bypasses a verb guard
- **taken**: pass-through to `pnpm install --force`; it never stands in for `--purge allow` or `--birth`. each consent stays its own flag
- **rework**: clean. flag semantics, no callers yet
- **confidence**: 50%. the task lists the flag with no sense
- **where**: case=_ entry 12
- **verdict**: settled by the director (S1). `--force` is a pnpm pass-through, documented as such in `--help` and the pr
