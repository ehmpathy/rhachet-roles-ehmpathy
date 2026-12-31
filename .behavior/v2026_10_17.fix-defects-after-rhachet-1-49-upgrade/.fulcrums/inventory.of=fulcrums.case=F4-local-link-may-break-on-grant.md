# F4: the local link ships; a grant cannot break it

## the fork

- **ship the link** — plain sessions load the repo's allows and hooks, per the wisher's words
- **hold the link** until a grant is observed against it

## taken: ship the link

the wisher asked for it by name, and the observed grant behavior leaves the link intact.

## observed (claude v2.1.330, `rhx probe.claude.settings-link`)

| run | settings.local.json before → after | grant saved? | claude says |
|-----|------------------------------------|--------------|-------------|
| `--what grant` (link) | link → link | no | "Couldn't save this change to …/.claude/settings.local.json" |
| `--what grant-nolink` (control) | absent → absent | no | same refusal |

- a grant neither writes through the link nor renames over it: claude refuses the save, names the
  refusal in the session, and holds the grant for that session alone
- the control refuses the same way with no link at all, so the cause is the linked `.claude` dir
  that rhachet's split layout builds — not the local link
- ⇒ on the split layout, an "always allow" grant never persists, link or not. the link changes
  naught about grants. that gap is rhachet's; it rides the F2 dispatch

evidence: `.temp/probe.claude.settings-link/20261128T153402Z.grant/` and
`.temp/probe.claude.settings-link/20261128T153447Z.grant-nolink/` (transcripts, steps, fixtures)

## rework: clean

delete one symlink, or replace it with whatever rhachet's reseed builds.

## confidence: 95%, and why not 100%

observed on one claude version. a later claude that writes through symlinks would land grants in
the tracked `settings.of.repo.json`; the probe re-measures it in one command.

## where

- `.agent/.actors/actor.via.repo=ambient/brain/.claude/settings.local.json`
- `.agent/repo=.this/role=any/skills/probe.claude.settings-link.sh`

## verdict

settled by observation, 2026-11-28. the director owed this check to the route; it is paid.
