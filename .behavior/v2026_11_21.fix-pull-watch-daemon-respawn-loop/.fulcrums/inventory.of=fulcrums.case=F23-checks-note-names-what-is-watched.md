# F23 — the checks-unwatched note names reviews and comments, not conflicts

## .the fork

#1947 says reviews, comments and conflicts are still watched when the checks read is refused. the daemon watches no merge conflicts today. name conflicts in the note, add a conflicts watch, or name only what is watched.

## .taken, and why

name only what is watched. a note that claims a conflicts watch would lie to the clone; a conflicts watch is new scope, and the order forbids additions.

## .rework

clean: one line in `as_watch_checks_unwatched_text`.

## .confidence

90%.

## .where

`git.pull.watch.alert.sh` (`as_watch_checks_unwatched_text`); test `checks [case1]`

## .verdict

open
