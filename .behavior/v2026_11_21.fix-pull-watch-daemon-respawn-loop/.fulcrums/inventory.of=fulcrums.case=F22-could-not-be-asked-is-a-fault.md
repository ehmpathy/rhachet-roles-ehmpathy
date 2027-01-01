# F22 — a walk that github could not be asked ends the walk as a fault, no login read

## .the fork

the walk checks a keyrack token with a graphql viewer read. a 401 means refused; any other failure means github could not be asked. on the latter: go on to the login spot, or stop as a fault.

## .taken, and why

stop as a fault. the login would be checked by the same github read, and an outage is no proof the keyrack token is bad. the fault lands in the outage path, which holds cursors and retries; a refused token, by contrast, falls to the login and never pauses the watch, as the order reads.

## .rework

clean: one branch in `get_watch_token_of_any_root`.

## .confidence

85%.

## .where

`git.pull.watch.daemon.sh` (`get_watch_token_of_any_root`), `git.pull.watch.token.sh` (`as_watch_token_status_of_miss`)

## .verdict

open
