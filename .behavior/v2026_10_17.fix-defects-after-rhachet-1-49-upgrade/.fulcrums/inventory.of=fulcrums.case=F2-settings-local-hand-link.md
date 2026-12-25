# F2: `settings.local.json → settings.of.repo.json` is a hand link; the durable fix is a rhachet reseed

## the fork

- **A (taken)** — hand-make the link in this repo now, and catch a reseed dream for rhachet
- **B** — leave the gap until rhachet ships the link
- **C** — have this repo's mechanic init write the link

## taken, and why at the time

the wisher: *"i thought settings.local.json should have symlinked into settings.of.repo.json so
that default non enrolled brains still get ambient"*. rhachet 1.49.2 does not build it
(`setBrainDirSettingsLayout.js` names no local arrow), yet re-includes `!/settings.local.json` in
the brain dir `.gitignore`. the layout is rhachet's, so C would put a layout rule in a role.

## rework

clean — delete one link.

## confidence, and why it is low

80%. the "always allow" grants claude writes to the local layer now land in the tracked
`settings.of.repo.json`. whether rhachet intends that is unconfirmed.

## where

- `.agent/.actors/actor.via.repo=ambient/brain/.claude/settings.local.json`
- dream: `dreams/v2026_10_17.reseed.rhachet-split-layout-settings-local-link.md`

## verdict

awaits council.
