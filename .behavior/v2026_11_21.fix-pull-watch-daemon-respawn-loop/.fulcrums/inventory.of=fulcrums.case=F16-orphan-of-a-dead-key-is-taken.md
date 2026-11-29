# F16 — a watch under a key with no live daemon is taken by the box's daemon

## .the fork

`is_watch_key_older` follows the mod: a key with no live daemon is older than any. so the one daemon of the box takes the watches of a dead key, even a key of a higher version.

1. take them (the mod's order): no daemon serves them, and the box's one daemon can
2. leave them under their own key until that key's daemon boots (the prior stock contract, pinned by sessionstart case4 t1 and lifecycle case5)

## .taken, and why

take (1). one daemon per box is the #1563 contract; a watch left under a dead key is a watch no one serves. the hook still spawns no daemon for such a record (sessionstart case4 t0 and t2 stay green), so the respawn loop stays closed. a taken watch with no live clone at its root ends by the extant dead-clone rule.

## .rework

clean: one clause in `is_watch_key_older`. two test asserts revised: lifecycle case5 and sessionstart case4 t1.

## .confidence

85%. the residue: a higher version that boots later takes the watch back on its first tick; one move each way, no loop.

## .where

`git.pull.watch.daemon.sh` (`is_watch_key_older`); `git.pull.watch.lifecycle.integration.test.ts` case5; `sessionstart.git-pull-watch.integration.test.ts` case4 t1

## .verdict

open
