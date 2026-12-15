# F7: drop the dependency drift on the cutover onto #1345

## .the fork

the tree has 15 uncommitted tracked edits, present before this route began: `.husky/*`, `package.json`,
`pnpm-lock.yaml`, `pnpm-workspace.yaml`, two deleted `patches/*`, and three `.claude` actor files.

- **carry** them onto a new branch cut from #1345
- **drop** them on that cutover

## .taken, why

drop: none is this route's work.

## .rework, why

dirty: a drop discards uncommitted edits no commit contains.

## .confidence, why low

70%. the edits predate this session; their author and intent are unread.

## .where

the cutover step of `5.1.execution.from_vision`.

## .verdict

**moot, settled by the director, 2026-12-04, with F5's reversal.** no branch move occurs, so the 15 edits
stay untouched in the tree: none dropped, none staged, none committed.
