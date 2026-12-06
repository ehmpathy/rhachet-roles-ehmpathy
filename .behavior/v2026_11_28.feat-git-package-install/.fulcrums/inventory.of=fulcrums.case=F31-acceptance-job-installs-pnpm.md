# F31 — the ci acceptance job installs pnpm, as the integration job does

- **fork**: add `pnpm/action-setup` to `test-shards-acceptance` in `.github/workflows/.test.yml` · or keep the acceptance journey off real pnpm (stub only), or skip it where pnpm is absent
- **taken**: add the step. the integration job already carries the same pinned step for `git.branch.rebase.lock`; the acceptance journey is the only proof the built verb works on real pnpm, and a skip would be a silent bypass. the runner ships yarn, not pnpm, so the suite failed loud there (`this journey needs pnpm on PATH`), as designed
- **rework**: clean. one step, a copy of a pinned step already in the file
- **confidence**: 85%. `.github/workflows/.test.yml` sits outside the skill dir and the hook; #1388 touches no `.github` file, but a later declapract practice upgrade of the workflow could drop a repo-local step, as it could the integration twin
- **where**: `.github/workflows/.test.yml` · job `test-shards-acceptance`
