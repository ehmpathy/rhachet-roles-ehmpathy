# inventory of fulcrums

| case | title | rework | status | confidence |
|---|---|---|---|---|
| F1 | an ehmpath email = `@ehmpath.com`, or a seaturtle address from this repo's own roster | clean | best-guessed | 85% |
| F2 | the ambient token is the stored gh login; the ambient identity is `git config user.email` | clean | best-guessed | 90% |
| F3 | the commit family keeps its bot-only author; an ambient token opens no pr unless its login is a seaturtle bot | clean | **agreed by the wisher (S2)** | — |
| F8 | the ambient bar: the email, then the gh login itself must pass F3's bot check | clean | **overruled by the wisher (S2)**: from email-alone to email + login | — |
| F9 | a gh login counts when it is a seaturtle bot or on an explicit list of ehmpath robot user logins (`ehm-seaturtle` first); one predicate gates the ambient spot and the pr open | clean | **overruled by the wisher (S3)** to admit the list; the shared predicate is best-guessed | 85% |
| F4 | the pull family's `EHMPATHY_SEATURTLE_GITHUB_TOKEN` env step stays, ahead of keyrack, under `as-ehmpath` only | clean | best-guessed | 75% |
| F5 | `git.commit.set` keeps its soft miss; the loud two-spot miss lands where a token is required | clean | best-guessed | 80% |
| F6 | `git.release` and `git.pull.watch` take no `--auth`, so they stay out of scope | clean | best-guessed | 85% |
| F7 | a hit names its spot: `(via keyrack)` or `(via ambient)`, conformed to bhuild#712 | clean | **conformed to bhuild#712** | — |
| F10 | a foreign-author refusal names one retry value, chosen by the author's login: robot → the other robot spot, person → `as-human` | clean | best-guessed | 85% |
| F11 | the token reads keep the `fetch_` prefix, as their family does | clean | **stands, ruled by the shepherd of briefs #16** | 65% |
| F12 | an ambient spot that is not usable is a caller-fixable miss (exit 2); a fault in the walk itself is a malfunction (exit 1) | clean | **stands, ruled by the shepherd of briefs #16** | 70% |
| F13 | the nitpicks answered by judgment, one dream caught (lift the auth walk out of git.commit) | clean | **stands, ruled by the shepherd of briefs #16** | 75% |
| F14 | the ambient token takes the standard seaturtle identity, as a keyrack personal token does | clean | **stands, ruled by the shepherd of briefs #16** | 65% |
| F15 | acceptance against live github is blocked by absent keys; integration cases plus the pr's CI are the proof | clean | **stands, ruled by the shepherd of briefs #16** | 70% |
| F16 | the route's vision and seeds name the twin, since the pr body must name its gap; shipped files name no consumer | clean | **stands, ruled by the shepherd of briefs #16** | 80% |
| F17 | the lock test masks the whole npm output tail, since node and npm vary it by host | clean | **stands, ruled by the shepherd of briefs #16** | 70% |
| F18 | remedy lines name `gh auth login`; no paved verb covers it, and the husky edits are not this change | clean | **stands, ruled by the shepherd of briefs #16** | 70% |
| F19 | the pr-open guide header predates this change; this change edits one word of it; the status move is a dream | clean | **stands, ruled by the shepherd of briefs #16** | 65% |
| F20 | `--auth as-human` refuses on an ehmpath box only where the gh login acts; a set with no `--push` accepts it | clean | best-guessed | 75% |
| F21 | the default, on an ehmpath box, refuses after an as-ehmpath miss and names `--auth as-ambient`; it never falls to as-ambient | clean | best-guessed | 80% |
| F22 | `as-robot:*` stays out of the commit and pull skills; the robot here is the seaturtle, named by its two `as-ehmpath-via-*` spots | clean | **stands, ruled by the shepherd of briefs #16** | 70% |
| F23 | the ambient miss says `gh has no login`; #712's verb is on this repo's term blocklist | clean | pushback posted on #1663 | 90% |
| F24 | any failed viewer read on a keyrack token is a keyrack miss, so the walk moves on; only a 401 is named a refusal | clean | **ruled by the driver, on the evidence**; the refusal line narrowed to a 401 by the shepherd of briefs #16 | — |
