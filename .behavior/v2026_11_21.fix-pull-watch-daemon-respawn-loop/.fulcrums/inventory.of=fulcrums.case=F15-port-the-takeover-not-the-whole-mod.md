# F15 — port the takeover into stock, not the whole mod daemon

## .the fork

the mod `git.pull.watch.daemon.sh` is a fork of an older stock daemon. it reads github through ambient gh auth, caches its token for 600s, and owes a sweep pass that stock lacks.

1. copy the mod daemon whole
2. port only what #1563 names (one daemon per box, the held-alert backoff) into the pr 1456 daemon

## .taken, and why

port (2). a whole copy would undo F11 (keyrack token only, never the human login), S1 (hold the token until github refuses it), and the 404 end note. the faulted-read backoff (2 ticks, up to 30 min) and the 404 end are already in pr 1456, and the 404 end is stronger than the mod's two-404 drop: one pull 404 ends the watch with a note.

## .rework

clean: the takeover sits in two new functions and one widened branch of `set_watch_records_stolen`; the hook's servable predicate stays as it was, so the respawn-loop cure holds.

## .confidence

88%. the residue: a mod behavior past #1563's four that the commander counts on, absent from stock.

## .where

`git.pull.watch.daemon.sh` (`set_watch_records_stolen`, `is_watch_key_older`, `set_watch_daemon_retired_if_idle`, `set_watch_outbox_entry_rest`)

## .verdict

open
