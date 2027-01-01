# S4 — the births cut: a daemon tick starts no extra process

## .said

order: pr 1456 must also carry the births cut of the git.pull.watch daemon, so that a daemon tick starts no extra process (no mktemp, awk, cat, sleep, jq pair, node keyrack read or node clone list per idle tick) while it keeps every behavior pr 1456 holds now (404 end, held-until-refused token, respawn-loop cure). source of truth, the seat mod files in nheuron.direction.rhachet-efficiency: .agent/repo=.mods/role=mechanic/skills/git.pull.watch/git.pull.watch.daemon.sh, git.pull.watch.operations.sh, git.pull.watch.token.sh, git.pull.watch.github.sh. a read of pr f1618818 finds none of the mod functions (set_watch_token_state, set_watch_fault_cause_of_file, set_watch_clone_list_here, set_watch_reach_table, set_watch_dead_clones_probed_if_due, the fifo nap). where the mod caches the token for 600s, pr 1456 keeps its stronger hold-until-refused.

option 4: the four files are uncommitted on the seat laptop, so no read from the grove reaches them. the full text of each follows in the next messages, one file per message, each headed with its path. port from that text.

## .settled

- pr 1456 carries the births cut: an idle daemon tick starts no extra process (no mktemp, awk, cat, sleep, jq pair, node keyrack read, node clone list)
- every behavior pr 1456 holds stays: the 404 end, the held-until-refused token, the respawn-loop cure
- source of truth: the four seat mod files, ported from the text the wisher pastes, one file per message
- the mod functions land: `set_watch_token_state`, `set_watch_fault_cause_of_file`, `set_watch_clone_list_here`, `set_watch_reach_table`, `set_watch_dead_clones_probed_if_due`, the fifo nap
- the token: the mod's 600s cache yields to pr 1456's hold-until-refused

## .landed

| where | what |
|---|---|
| `git.pull.watch.token.sh` | the token read of the mod: one jq per read, no mktemp, no cause pipe chain (S5) |
| `.dream/v2026_11_25.fix.pull-watch-births-cut-rest-of-the-mod.md` | the daemon, operations, and github mod files: blocked on source |
