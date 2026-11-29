# S6 — the rest of the births cut: source pushed, port the takeover, bind #1563

## .said

the source for the rest of the cut is pushed. read it with rhx git.repo.get lines --in uladkasach/nheuron --ref direction/rhachet-efficiency --paths <path>: .agent/repo=.mods/role=mechanic/skills/git.pull.watch/git.pull.watch.daemon.sh (one daemon per box: a newer daemon takes over older watches and retires them; faulted reads back off 2 ticks up to 30m; two 404s drop a watch), git.pull.watch.operations.sh (stop_watch_daemon_pid), and skills/git.pull.watch.daemon.takeover.integration.test.ts (red on no takeover, green after). this serves ehmpathy/rhachet-roles-ehmpathy#1563: bind it to your pr. port it into stock with the test, ci green, pr ready for the commander review. the commit switch is the commander: stage and hold the message until it opens. no merge, no release.

## .settled

- source: `uladkasach/nheuron` at `origin/direction/rhachet-efficiency`, under `.agent/repo=.mods/role=mechanic/skills/git.pull.watch/`
- port into stock: one daemon per box (a newer key takes every older key's watches, then retires that daemon), with the takeover test, red before and green after
- pr 1456 binds #1563
- the commit switch is the commander's: stage, hold the message, no commit until it opens
- no merge, no release

## .landed

| where | what |
|---|---|
| `git.pull.watch.daemon.sh` | the takeover (`is_watch_key_older`, `set_watch_daemon_retired_if_idle`) and the held-alert backoff |
| `git.pull.watch.daemon.takeover.integration.test.ts` | the stock port of the mod test: 3 red on head, green after |
| `git.pull.watch.delivery.integration.test.ts` | case7e: a held alert tries 10 times in 10 ticks on head, about 5 after |
| `git.pull.watch.lifecycle.integration.test.ts`, `sessionstart.git-pull-watch.integration.test.ts` | the one-daemon-per-key asserts, revised to one daemon per box |
| pr 1456 body | `Fixes #1563` |
