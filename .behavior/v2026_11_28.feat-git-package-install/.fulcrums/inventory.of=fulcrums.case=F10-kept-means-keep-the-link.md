# F10 — what `--store kept` means

- **fork**: (a) `kept` = the shared pnpm store, always · (b) `kept` = keep the pnpm store `node_modules` links today (read from `.modules.yaml` `storeDir`); on a fresh tree, pnpm's default
- **taken**: (b). under (a), a tree that once ran `--store tree` turns every later bare apply into a move back to the shared pnpm store: a purge, refused without consent, on the most common call. under (b) the bare apply never moves, and the word means what it says
- **cost**: no flag moves a tree back to the shared pnpm store. a human who wants that removes `.temp/pnpm.store` and `node_modules`, then runs the bare apply (a fresh tree). inventory 22 records it as impossible by contract
- **evidence**: the dimensional-decomposition peer review (r1, blocker.1) found the hidden "linked today" axis and the un-walked reverse move; `.modules.yaml:1701` records the link the verb reads
- **rework**: clean. one branch where `kept` casts to a path
- **confidence**: 75%. the proven mod's clamps would show which sense it took
- **where**: dimensions d3, d4 and the d3 × d4 product · case=9 [t2] · o1, o2, o11
- **verdict**: —
