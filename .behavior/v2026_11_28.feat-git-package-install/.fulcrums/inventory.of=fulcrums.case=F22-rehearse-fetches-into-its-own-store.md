# F22 — where a rehearse fetches its packages

- **fork**: the rehearse points pnpm at a store inside its copy (`--store-dir $copy/.temp/pnpm.store`), a cold install · or at the store the apply would use, a warm install that writes outside the copy
- **taken**: the store inside the copy. [i3] says a rehearse never writes the real tree, and under `--store tree` the apply's store sits in the real tree's `.temp`; a warm rehearse would write there. under `--store kept` the target is a store other trees share, and a rehearse that adds files to it is a write no caller asked for (F7). the cost is named: a rehearse is a cold install, slower than the apply and reliant on the registry, and a store move inside the copy makes pnpm relink there, which the rehearse confirms off (F11)
- **rework**: clean. one argument to `compose_pnpm_args` in `do_rehearse`; the alien scan still proves the real tree untouched
- **confidence**: 70%. a caller who reads rehearse as a cheap check meets a slow one; a warm rehearse via a hardlink of the tree store into the copy is plausible but unproven against pnpm's index writes
- **where**: `git.package.install.sh` · `do_rehearse`
