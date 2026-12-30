# F10: an approval grants the local level even where a sponsor ran `block`

## .the fork

`git.release.uses block` is an alias of `del`, so a local revoke and a tree that was never granted are the same record: no stamp. the approval grants the local level, so a sponsor who ran `block` to mean "push all day, never ship" meets an approved pr that ships anyway. the run can:

- **let the approval beat the revoke** — the wish says an approval is `the same as allow for that pr`, scoped to a pr, and names the org and global blocks as the ones that still apply
- **keep a distinct deny** — the meter records an explicit revoke apart from unset, and an approval cures unset and spent but never a deny

## .taken, why

the approval beats the local revoke. the wisher named the two levels a human approval may not override, org and global, and left the local level, the one a stamp grants, to the approval. a sponsor who must stop a ship has the global and org blocks, and a review that never lands.

## .rework, why

dirty: a distinct deny changes the meter file format, `block`, `del`, and `get`, and every reader of the file would have to treat the deny. the `--help` example (`push all day; never ship`) would change with it.

## .confidence, why

65%. the wish is silent on a revoke, and the `--help` example of the meter shows a use of `block` that an approval now overrides.

## .where

`git.release._.guard_release_meter.sh`, the approval grant of the local level.

## .verdict

verdict: ruled, stands as built, by the shepherd of #16, 2026-12-30.
