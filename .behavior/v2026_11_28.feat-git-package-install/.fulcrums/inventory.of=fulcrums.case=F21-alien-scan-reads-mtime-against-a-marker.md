# F21 — how the rehearse sees a write outside its copy

- **fork**: compare each real-tree path's mtime against a marker touched just before pnpm runs (`find -newer`) · or hash the whole real tree before and after the rehearse
- **taken**: the mtime marker. every filesystem a mechanic tree sits on here (ext4, xfs, btrfs, tmpfs, apfs) keeps sub-second mtimes, so a write after the marker reads as newer. a marker set one second back, to cover a coarse filesystem, was tried and refuted: it flagged the fixture's own writes from the second before as aliens. a whole-tree hash reads every byte of `node_modules` twice, minutes on a real tree, for a filesystem class no mechanic uses
- **rework**: clean. a hash scan replaces one `find` in `do_rehearse`
- **confidence**: 80%. a tree on a coarse-mtime filesystem (fat32, some network mounts) would miss a write in the marker's own second
- **where**: `git.package.install.sh` · `do_rehearse`
