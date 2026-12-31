# F20 — the daemon walks the keyrack spot per root, then the login spot once

## .the fork

the #1663 walk `as-ehmpath` reads keyrack, then the login, at one cwd. the daemon serves many repo roots, and keyrack's bare key resolves only where a root holds a `keyrack.yml`. two shapes:

1. run the full `as-ehmpath` walk at each root, until one grants
2. run `as-ehmpath-via-keyrack` at each root; then, with no grant, `as-ehmpath-via-ambient` once

## .taken, and why

shape 2. the login is a fact of the box, not of a root: one read of it answers for all. shape 1 would read `gh auth token` once per root that keyrack misses. the worst status across roots (refused > locked > blocked > absent > fault) feeds the pause cause, so a locked key at one root is not hidden by a root with no manifest.

## .rework

clean: one loop in `get_watch_token_of_any_root`.

## .confidence

85%. the residue: the login read runs from the first root's cwd; its git email bar reads that root's git config.

## .where

`git.pull.watch.daemon.sh` (`get_watch_token_of_any_root`, `set_watch_token_none`); test `token [case1..case7]`

## .verdict

open
