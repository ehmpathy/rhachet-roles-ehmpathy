# F14 — the ambient token takes the standard seaturtle identity, as a keyrack personal token does

- **fork**: a commit authored from an ambient gh token needs an author. which identity?
  - (a) derive it from the ambient login, which the walk reads and then drops
  - (b) keep the extant rule in `get_one_seaturtle_identity`: an app token (`ghs_`) goes to the app bot, any other token goes to the standard seaturtle
  - (c) refuse the ambient spot where the login differs from the standard identity
- **taken**: (b). the walk adds a spot, not a token kind. an ambient `gho_` token is the same user account (`ehm-seaturtle`) that a keyrack `ghp_` token opens a pr under today, and that rule already lands two contributors on a squash. a new derivation would fork the rule in two places, for one account
- **rework**: clean — the identity helper is one function; (a) would add the login as a walk output and swap one call
- **confidence**: 65% — no live pr yet proves the squash author for the ambient path. the keyrack personal-token path is the evidence, by the same user account
- **where**: `keyrack.operations.sh` (`get_one_seaturtle_identity`, `assert_token_identity_in_sync`), `git.commit.set.sh`, `git.commit.push.sh`
- **the assumption this records**: the ambient login `ehm-seaturtle` opens a pr as the user the standard seaturtle author resolves to. a break is a third contributor on squash, which push's identity check cannot see for a non-app token. the first live ambient push settles it
- **also answered here**
  - the pull family's env token (`EHMPATHY_SEATURTLE_GITHUB_TOKEN`) skips the walk's login bars: kept, as F4 says. it is the ci grant, a robot token a human put there on purpose, never a stored person's login
  - `EHMPATH_ROBOT_USER_LOGINS` is a hand-kept roster: F9 says so, and names the cost. an itemized constraint in an inventory is a follow-up for the repo's owner, since this repo keeps no inventory of constraints yet
- **verdict**: **stands**, ruled by the shepherd of briefs #16
