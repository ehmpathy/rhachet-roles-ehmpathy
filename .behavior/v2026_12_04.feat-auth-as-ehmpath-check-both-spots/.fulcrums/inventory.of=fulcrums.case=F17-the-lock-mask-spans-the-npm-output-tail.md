# F17 — the lock test masks the whole npm output tail

- **fork**: the rebase lock test masks all text after `install output:` as a unit. narrow it, or keep it?
  - (a) narrow the mask to known npm lines
  - (b) keep the tail mask
- **taken**: (b)
  - the tail is a node stack trace and npm error text; both change by node and npm version, and by host path
  - a narrow mask would pass on one box and fail on the next, a flake the mask exists to end
  - the lines before `install output:` stay fully snapped, so the test still proves the lock's own report
- **rework**: clean
- **confidence**: 70%
- **where**: `git.branch.rebase.lock.integration.test.ts`
- **verdict**: **stands**, ruled by the shepherd of briefs #16
