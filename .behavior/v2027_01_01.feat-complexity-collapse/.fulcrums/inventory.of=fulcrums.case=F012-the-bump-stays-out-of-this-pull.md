---
rework: clean
revoke: two-way
disputes: enroll-impl-arch-defects/i004/blocker.1
confidence: 92%
verdict: null
---
# F012 — the dependency bump stays out of this pull

- fork: the review says the bump, the dropped patch, and the `prepare:rhachet` edit ride this pull
- taken: dispute. the director decided the bump stays unstaged and out of this pull; the review reads the disk tree, and the pull carries only what is staged and committed
- reachable: no. the bump files are unstaged, and the commit names only the route's own files
- rational: no. the next commit cannot add them while the decision stands
- relevant: no. the wish asks for two rules, and the bump is another pull's
- baseless: no. the decision is in the director note, and the git status shows the files unstaged
- reckless: no. a wrong dispute leaves the bump on disk, and the next review names it again
- orphaned: no. none, the bump has its own owner and the director has it
- rework: clean
- revoke: two-way
- where: `package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml`, `patches/`
