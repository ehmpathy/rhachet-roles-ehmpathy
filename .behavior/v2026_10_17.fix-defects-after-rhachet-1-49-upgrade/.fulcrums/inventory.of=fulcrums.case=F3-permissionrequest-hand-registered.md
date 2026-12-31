# F3: the PermissionRequest hook stays hand-registered in `settings.of.repo.json`

## the fork

- **A (taken)** — restore the entry by hand, as #576 first registered it in `.claude/settings.json`
- **B** — have the mechanic init write the entry on each `rhx init`, so consumer repos get it too

## taken, and why at the time

the migration to the split layout dropped the hand entry, so the seam was off. rhachet role hooks
have no PermissionRequest event (no such string in rhachet dist). A restores the prior state at the
smallest diff; B extends the seam to every consumer, a new behavior the wish did not ask for.

## rework

clean — a removed entry, or an init change later.

## confidence, and why it is low

85%. rhachet keeps the entry through `rhx init --hooks` (verified), but a fresh layout never writes
it, so a future migration could drop it again.

## where

- `.agent/.actors/actor.via.repo=ambient/brain/.claude/settings.of.repo.json` (`hooks.PermissionRequest`)
- dream: `dreams/v2026_10_17.reseed.rhachet-split-layout-settings-local-link.md` (`.related gap`)

## verdict

awaits council.
