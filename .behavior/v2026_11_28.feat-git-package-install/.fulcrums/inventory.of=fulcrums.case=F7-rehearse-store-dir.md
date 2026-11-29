# F7 — where a rehearse puts pnpm's store dir

- **fork**: (a) a rehearse with `--store kept` lets pnpm add packages to the shared pnpm store, and the alien check exempts that dir · (b) a rehearse always points pnpm's store dir inside its copy, so the alien check has no exemption
- **taken**: (b). an exemption is a hole in the proof the rehearse exists to give; a copy-local store dir costs one cold fetch per rehearse and keeps the seal whole
- **evidence**: the task requires the rehearse to "refuse a purge or an alien touch" with no exemption named; with (a), a kept-store rehearse writes into `/home/camper/.local/share/pnpm/store/v10`, outside the copy, on every run that fetches a new package
- **rework**: clean. one argv choice inside the rehearse branch
- **confidence**: 65%. the proven mod may do (a); its 16 clamps would show which
- **where**: yield § the outputs, o13 note · case=6 [t2]
- **verdict**: —
