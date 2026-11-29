# S7 — the watch is a read: fall back to ambient gh auth

## .said

why not fallback to ambient? this is a readonly operation right? ambient should be fine.

the watch is a read, so where no keyrack token is on hand it falls back to the ambient gh auth of the box instead of a stop or a refusal; a keyrack token still wins when present. update the code, its test (a case with no keyrack token reads via ambient), and the pr body line he quoted. then reply in his comment thread with what changed and the head sha (gh as the crew own pr, --auth as-human is allowed for that reply), push, and report the head sha to me. do not merge or release.

## .settled

- overturns F11 (keyrack token only, never the human login): a read may use the box's ambient gh auth
- order: a keyrack token wins when present; with none on hand, the daemon reads via ambient gh auth, not a pause
- owed: the code, a test case with no keyrack token that reads via ambient, the pr body line, a reply in the commander's thread with the head sha (`--auth as-human` allowed), a push
- no merge, no release

## .landed

| where | what |
|---|---|
| `git.pull.watch.token.sh` | `get_watch_token_login`: one bounded `gh auth token`, held like any token, source `login` |
| `git.pull.watch.daemon.sh` | the login read after both keyrack keys, on a keyrack fault too; a 404 under it earns one fresh keyrack read |
| `git.pull.watch.alert.sh` | the 404 note names the box's gh login |
| `git.pull.watch.token.integration.test.ts` | case6: no keyrack token, reads via the gh login (red on the prior head); a keyrack grant wins and the login is not read |
| pr 1456 body | the keyrack-only line, revised |
