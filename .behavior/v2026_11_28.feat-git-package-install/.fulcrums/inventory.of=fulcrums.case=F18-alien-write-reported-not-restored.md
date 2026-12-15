# F18 — what a rehearse does when it finds an alien write

- **fork**: restore each alien path from the copy's baseline, and render `real node_modules: untouched ✔ (restored …)` as o13 shows · or report the alien, keep the copy for inspection, render `real tree: touched ✗`, and exit 1
- **taken**: report, never restore. the alien scan reads mtimes, so it knows a path moved, not what the path had before; a restore from the copy writes the real tree a second time on a guess, and the copy's baseline is a hardlink that may share the inode pnpm just wrote. an honest `touched ✗` plus the path list lets a human judge; a false `untouched ✔` would hide the one fault the rehearse exists to catch
- **rework**: clean. a restore is one loop in `do_rehearse` over the alien list, and one render line
- **confidence**: 85%. a real rehearse on pnpm 10.24.0 found no alien, so the branch has fired only in the stub clamp ([case6] t1)
- **where**: `git.package.install.sh` · `do_rehearse`
