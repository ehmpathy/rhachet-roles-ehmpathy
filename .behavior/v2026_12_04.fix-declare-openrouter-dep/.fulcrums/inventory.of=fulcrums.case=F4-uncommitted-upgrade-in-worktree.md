# F4 — the worktree's uncommitted dep upgrade is kept apart from the fix

## .the fork

the worktree arrived with uncommitted changes this route did not make: rhachet 1.54.1 → 1.55.1, `rhachet-brains-openrouter` 0.1.4 → 0.2.0, bhrain 0.42.4 → 0.45.0, bhrowser 0.1.0 → 0.3.0, bhuild 0.24.0 → 0.26.0, ghlitch 0.3.0 → 0.4.0, declapract-typescript-ehmpathy 0.50.0 → 0.51.3, two patches deleted, `pnpm-workspace.yaml` emptied, `init.claude.permissionrequest.sh` dropped from `prepare:rhachet`, and `.husky/*` + actor settings edits.

- **ride along** — one PR, one lockfile churn
- **keep apart** — the fix PR carries only the manifest move + the tests; the upgrade lands on its own

## .taken, why

keep apart, by default. the drop of `init.claude.permissionrequest.sh` from `prepare` and the two patch deletions are behavior changes a reviewer of a dependency fix would not expect to see.

## .what it also decides

the version the fix pins. kept apart, the fix moves `rhachet-brains-openrouter 0.1.4` (main's pin) into `dependencies`; ridden along, it moves `0.2.0`. either works for the consumer; the lockfile churn differs.

## .rework

clean — a matter of which files get staged into which commit.

## .confidence — 60%, why low

these edits may be the wisher's own `rhx upgrade` run, meant to ship with this fix. the wisher owns this call: ask once, at the end of the vision.

## .verdict

overturned by the wisher (seed S1): the upgrade rides along as routine bumps. each brain is pinned at the version installed in this tree, which the tests run against: `rhachet-brains-openrouter` 0.2.0, `rhachet-brains-xai` 0.3.3.
