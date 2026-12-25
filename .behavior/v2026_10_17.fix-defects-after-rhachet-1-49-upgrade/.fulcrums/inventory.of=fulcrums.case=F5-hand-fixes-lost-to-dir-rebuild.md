# F5: the hand fixes ship as tracked files; the mechanic init does not own them

## the fork

- **A (taken)** — commit the brain dir's settings files (`settings.of.repo.json` with the
  PermissionRequest entry, the `settings.local.json` link, the grove arrows), so a rebuild of the
  dir restores them from git
- **B** — have the mechanic init findsert the PermissionRequest entry and the local link on every
  `rhx init`

## why it surfaced

on 2026-11-26 a second `rhx upgrade` (rhachet 1.50.0) ran on this branch. afterward both hand
fixes were gone: no PermissionRequest entry in `settings.of.repo.json`, no `settings.local.json`.
three `settings.of.repo.<stamp>.bak.json` files from `init.claude.permissions.sh` show the file was
re-seeded. measured on 1.50.0:

- `npx rhachet init --hooks` keeps both fixes (re-applied, then re-synced: both present)
- `setBrainDirSettingsLayout` never touches `settings.local.json`
- the prune step drops only hooks of unlinked roles

so neither rhachet step erased them. the brain dir was untracked (`??`) at the time, so a rebuild
of that dir from scratch drops them — the likeliest cause, though the exact trigger is unobserved.

## taken, and why at the time

the brain dir's own `.gitignore` re-includes each of these files, so rhachet intends them tracked.
once committed, a rebuild restores them via git, and a diff shows any regen that drops one.

B would turn the PermissionRequest seam on in every consumer repo of the mechanic role. that is a
security-relevant behavior change for other repos, out of scope for a defect fix. caught as a
dream for its own route.

## rework

clean — either the files stay tracked, or a later route moves ownership into the init.

## confidence, and why it is low

85%. the rebuild trigger is inferred, not observed. a regen path that rewrites a tracked file and
drops the entry would still lose it, but would show in `git diff`.

## where

- `.agent/.actors/actor.via.repo=ambient/brain/.claude/settings.of.repo.json`
- `.agent/.actors/actor.via.repo=ambient/brain/.claude/settings.local.json`
- dream: `dreams/v2026_09_13.fix.decide-permissions-hook-undeclared-in-role.md`

## verdict

best-guessed, awaits council.
