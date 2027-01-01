# F19 — the box's gh login is the third token source, read after both keyrack keys

## .the fork

the commander's review asks the watch, a read, to fall back to the box's ambient gh auth where keyrack has no token. two shapes:

1. read `gh auth token` once (bounded), hold that token like any other, and pass it as `GH_TOKEN`
2. run each `gh api` read with no `GH_TOKEN`, so gh picks its own auth per call

and two smaller calls:

- the word: this code already says `ambient` for the grove's keyrack token (`@all.prep.GITHUB_TOKEN`), so the new source is `login`, shown as `gh login` in notes and logs
- a keyrack fault: it also leaves no keyrack token on hand, so the login serves there too

## .taken, and why

shape 1. every read still names its token, so the 401 retry, hold-until-refused (S1), and the 404 note's source label all work unchanged, and the login costs one `gh` process per daemon life. a keyrack token wins: the login is read only after both keyrack keys come back without a grant. a daemon on the login keeps it until github refuses it or the daemon restarts; a 404 under it earns one fresh keyrack read, as under the grove token.

## .rework

clean: one function in `token.sh`, one tail in `get_watch_token_of_any_root`, a label and a 404 note.

## .confidence

85%. the residue: a seaturtle unlock while the daemon holds the login takes effect at the next refusal or restart, not at once.

## .where

`git.pull.watch.token.sh` (`get_watch_token_login`), `git.pull.watch.daemon.sh` (`get_watch_token_of_any_root`, `is_watch_token_retry_owed`, `as_watch_token_source_label`), `git.pull.watch.alert.sh` (`as_watch_gone_text`); test `token [case6]`

## .verdict

superseded by S8: the watch's own login read is gone; the #1663 walk reads the box's login, with its four robot bars (F20)
