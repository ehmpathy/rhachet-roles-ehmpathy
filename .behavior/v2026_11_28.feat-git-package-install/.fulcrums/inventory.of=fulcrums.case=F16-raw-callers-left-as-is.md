# F16 — four skills that run a raw `pnpm install` stay as they are this round

- **fork**: rewire `git.branch.rebase.lock.sh:182`, `declapract.upgrade/exec.sh:79`, `set.package.install.sh:203`, and `set.package.upgrade.sh:91` through `rhx git.package.install` now · or leave them, catch a dream, flag it in the pr
- **taken**: leave them. each is its own skill with its own suites and contract; the rebase lock speaks npm, pnpm, and yarn, `declapract.upgrade` sits beside #1388, and the two `set.package` verbs run pnpm after a `package.json` edit of their own. a rewire ripples past this diff (fails CLEAN under scouts-honor). the rewire is also the moment the verb's seams split into an operations lib (F26)
- **cost of the guess**: until the rewire lands, those four paths can still hit a no-tty purge abort, run lifecycle hooks on a live tree, or run beside a claimed install ([i8])
- **rework**: dirty-ish. four skills, four suites, one contract each; no caller of this verb hardens against it, so a later rewire tears down naught here
- **confidence**: 75%. the wisher may want the rebase lock rewired in this pr, since it is the commonest raw call
- **where**: `.dream/2026_11_28.route-raw-pnpm-install-callers-through-git-package-install.dream.md`
