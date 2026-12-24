# F3 — can an ambient gh login open a pr in the commit family?

- **the problem**: the commit family authors every commit as a seaturtle bot, picked by token prefix (`get_one_seaturtle_identity`: `ghs_` → the app bot, all else → `seaturtle[bot]`; `git.commit.set.sh:1041` names it: "the commit is always authored as seaturtle[bot]"). a clone's gh login token is a `gho_` token for the user `ehm-seaturtle`. a pr opened under it would show a third contributor on squash. `assert_token_identity_in_sync` checks `ghs_` tokens only, so today it would pass silently
- **fork**:
  - (a) accept the third contributor on an ambient pay
  - (b) an ambient pay authors the commit as the gh login's own identity; the push guard widens to accept the clone
  - (c) the commit family keeps its bot-only author; for a token from the ambient spot, push's identity check reads its login and refuses a non-bot login before the pr opens, and names the two fixes: unlock keyrack, or `--auth as-human`. the check reads the login, never the spot alone, since `gh auth login --with-token` can persist a seaturtle bot token, which must pass. a login read that faults refuses too (fail closed), since no later guard checks the pr opener. the pull family takes the ambient token in full
- **taken**: (c). (b) breaks two extant invariants on purpose: the bot-only author at `git.commit.set.sh:1041`, and the clone's absence from `is_one_seaturtle_identity_name`, which the sponsor guard leans on so a clone can never sponsor its own commits (`keyrack.operations.sh:231-234`). (c) breaks none, and it closes the silent third-contributor gap for any non-bot token, not only an ambient one
- **rework**: clean. (b) can land later on top of (c) — it widens what (c) refuses; it tears naught down
- **confidence**: 65%. the cost of (c): on a clone box with a locked keyrack, `git.commit.push` still cannot open a pr as the robot; the clone unlocks keyrack or opens it as `as-human`, as today. the wisher may prefer (b) for that box
- **where**: `skills/git.commit/git.commit.push.sh` (the identity check, :588-620), `keyrack.operations.sh`
- **verdict**: **agreed** by the wisher (seed S2). and since F8's verdict puts the same bot check inside the ambient spot itself, an ambient token that reaches push is a bot token by construction: the check lives once, in the walk, and push needs no ambient branch of its own
- **supersedes**: the first best guess, (b), at 55%. the reversal came from a read of `git.commit.set.sh:1041` and the sponsor-guard note
