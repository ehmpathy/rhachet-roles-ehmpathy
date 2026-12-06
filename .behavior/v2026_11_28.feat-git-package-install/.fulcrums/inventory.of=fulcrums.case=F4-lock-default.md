# F4 — `--lock` default

- **fork**: frozen or refresh by default
- **taken**: frozen. the safe default never rewrites a committed lockfile; refresh is the deliberate step (`rule.require.safe-by-default`)
- **rework**: clean
- **confidence**: 85%. the task orders `frozen|refresh` frozen-first, as it does `plan` first
- **where**: dimensions d2
- **verdict**: —
