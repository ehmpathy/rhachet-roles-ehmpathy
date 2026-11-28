# F13 · worktree changes this route never made stay out of the pr and its review answers

## .the fork

the worktree carries edits that predate this route and that no step of it made: `.husky/check.timestamps.sh`, `.husky/check.nvm.sh`, `.husky/pre-commit`, new `.husky/check.secrets.sh` and `.husky/check.timestamps.lock.sh`, `.gitattributes`, `.gitignore`, `pnpm-lock.yaml`, `pnpm-workspace.yaml`, two deleted `patches/*`, the actor settings, `.agent/repo=.this/role=any/boot.yml`, and the dependency hunks of `package.json`. the guard reviews `since-main`, so its lanes graded them (repo-rules blocker.1, mech-failhides nitpicks 1 and 4, arch-hazards-maintenance blocker.1).

paths: answer those concerns by edits to files this route does not own, or leave them to their owner and keep them out of the commits.

## .taken: out of scope

- the drive's record and transcript show no edit by this route to any of them
- they form a coherent set of their own (a hook practice upgrade and dependency bumps), the work of another hand in flight
- an edit here would change another author's work with no ask, and would ship it inside a lift pr under the wrong name
- the commits stage this route's files by name; none of these is staged. the route's only `package.json` hunk is the rsync include

## .rework: clean

if the commander wants them in this pr, they stage as is; no file of this route depends on them.

## .confidence: 90%

the one doubt: the worktree's `.husky` hooks run on this route's commits, so their rules bind the commit even though they are not part of it. the snapshot clock times were masked for that reason.

## .lever not spent

a guard edit (`--paths-wout`) would keep the lanes off these files. `rhx route.mutate grant get` reads blocked, so that lever needs a human: `rhx route.mutate grant allow`.

## .verdict

awaits the commander.
