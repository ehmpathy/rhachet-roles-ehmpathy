# F30 — a plan reads the tree without the install claim

- **fork**: `--mode plan` takes the claim as apply and rehearse do · or a plan reads with no claim
- **taken**: no claim. a plan writes naught and runs no pnpm, so it cannot break [i8]; with a claim, a plan would refuse while any apply runs, and a crashed apply's claim would block a read-only call. the apply re-reads and re-predicts under its own claim, so a plan read mid-apply can mislead only the render, never the install
- **rework**: clean. drop the `MODE != plan` test in `main`
- **confidence**: 80%. a plan read amid an apply's relink can print a stale prediction
- **where**: `git.package.install.sh` · `main`
