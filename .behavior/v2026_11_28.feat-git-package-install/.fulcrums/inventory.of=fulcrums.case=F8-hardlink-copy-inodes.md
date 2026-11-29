# F8 — a hardlink copy shares inodes with the real tree

- **fork**: (a) hardlink every file into the rehearse copy, as the task says, and trust pnpm to replace files by rename · (b) hardlink package content, but give real copies to the files pnpm rewrites (`node_modules/.modules.yaml`, `node_modules/.pnpm/lock.yaml`, `pnpm-lock.yaml`)
- **taken**: (b). a hardlink is no copy for a file rewritten in place: a truncate-and-write in the copy changes the real tree's file. under (a), the rehearse's own proof (real `node_modules` untouched) either fails on every run, or passes only if pnpm writes each metadata file by atomic rename, a fact not verified
- **evidence**: hardlinks share one inode (POSIX `link(2)`); the task names "a hardlink copy" and "prove the real node_modules untouched"; whether pnpm 10.24.0 writes `.modules.yaml` via rename is unverified
- **rework**: clean. a short list of paths copied rather than linked, inside the rehearse branch
- **confidence**: 60%. if execution proves pnpm writes each by rename, (a) is safe and the list is cut
- **where**: case=6 · o6 · o13
- **verdict**: —
