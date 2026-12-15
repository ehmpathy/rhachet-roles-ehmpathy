# F11 — a rehearse sets the purge confirm off inside its copy

- **fork**: (a) the copy runs with the purge confirm off, always · (b) the copy keeps the caller's consent, so a rehearse without `--purge allow` aborts on any purge in the copy
- **taken**: (a). F7 points pnpm's store dir inside the copy, so every rehearse of a live tree is a store move inside the copy, and pnpm must purge the copy's node_modules. a purge there unlinks only the copy's names; the real files keep their other links. under (b) every rehearse of a live tree would abort
- **what keeps [i1] whole**: the consent guard runs before the copy is made, against the real tree's target (`guard_purge`), so a rehearse of a purge the caller has not consented to is still refused, same as an apply
- **evidence**: a real rehearse on this tree (pnpm 10.24.0) logged `Recreating …/rehearse.<stamp>/node_modules` and finished; the alien scan of the real tree found no write
- **rework**: clean. one argument to `compose_pnpm_args` in `do_rehearse`
- **confidence**: 85%. a pnpm whose purge reaches past the copy's own dir would show as an alien, and the rehearse refuses it
- **where**: `git.package.install.sh` · `do_rehearse`
