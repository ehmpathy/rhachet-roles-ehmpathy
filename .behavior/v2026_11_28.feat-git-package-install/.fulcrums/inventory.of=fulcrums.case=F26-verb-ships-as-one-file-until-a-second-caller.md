# F26 — whether the verb splits into an operations lib now

- **fork**: split the claim, the purge predictor, the patch read-back, and the rehearse copy into `git.package.install.operations.sh` now · or ship one file, and split when a second caller sources it
- **taken**: one file. no caller sources these today; the four raw pnpm callers are routed through the verb in a follow-up (F16, dream caught), and that follow-up is the moment the seams earn a lib, with the caller's needs in view (the EXIT trap a lib must not overwrite, which the review names). a split now guesses at the shape a caller will need (wet over dry)
- **rework**: clean. the seams are already named functions with headers that name their outputs; a move to a sourced file changes no call site
- **confidence**: 75%. a large file is harder to read whole; each function reads alone
- **where**: `git.package.install.sh`
