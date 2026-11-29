# F6 — the word `store`

- **fork**: keep `--store kept|tree` and `.temp/pnpm.store` as lifted · or rename to dodge the blocklist (`--storage`, `--cache`)
- **taken**: keep. it is pnpm's own word (`store-dir`, `pnpm store prune`); vocab imported from a dependency is out of the domain-term scope. a rename would make the flag read as a different concept from the pnpm docs a human reads beside it. prose qualifies it as `pnpm store`
- **cost**: the write hook asks for a retry on each file that names it
- **rework**: clean. flag rename before any caller
- **confidence**: 80%
- **where**: every vision artifact
- **verdict**: —
