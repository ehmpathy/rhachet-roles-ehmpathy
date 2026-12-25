# inventory of fulcrums

| case | title | rework | status | confidence |
|------|-------|--------|--------|-----------|
| F1 | the four `rhachet roles boot` onBoot hooks are deleted, not version-gated | clean | ruled: director holds the call (delete) | 100% |
| F2 | `settings.local.json → settings.of.repo.json` is a hand link in this repo; the durable fix is a rhachet reseed | clean | ruled: director holds the call (keep link, dispatch upstream) | 100% |
| F3 | the PermissionRequest hook stays hand-registered in `settings.of.repo.json` | clean | best-guessed; rhachet 1.50 still has no role hook for the event | 85% |
| F4 | the local link ships; a grant cannot break it | clean | settled by observation: claude refuses the save, link intact; control refuses too | 95% |
| F5 | the hand fixes ship as tracked files; the mechanic init does not own them | clean | best-guessed, awaits council; ownership queued as task #f590571f (`dispatch/v2026_12_24.this.own-permissionrequest-seam-entry.md`) | 85% |
| F6 | the settings-link probe stays a repo skill, with its fake-claude test | clean | best-guessed, awaits council | 90% |
| F7 | `asWrappedCommands` and `asUnaccountedCommands` both stay | clean | best-guessed, awaits council | 88% |
| F8 | on rebase, take main's copy wherever #1028 already fixed a part; port only what main lacks | clean | best-guessed; applied at the rebase onto main, awaits council | 85% |
| F9 | the lookup's allow-only verdict is deferred to a dream, not fixed here | clean | best-guessed, awaits council | 80% |
| F10 | main's 19 skips in paid-brain and live suites stay; this pr declines to lift them | clean | best-guessed, awaits council | 82% |
| F11 | the check-permissions overrun under host load (case58, 11013ms) goes to its own pr, not this one | clean | best-guessed, awaits council; flagged urgent to the director | 75% |
| F12 | claude's own engine runs in no ci test; the fake-claude suite and the hand run stand in | clean | best-guessed, awaits council; no claude credential in keyrack or ci | 78% |
