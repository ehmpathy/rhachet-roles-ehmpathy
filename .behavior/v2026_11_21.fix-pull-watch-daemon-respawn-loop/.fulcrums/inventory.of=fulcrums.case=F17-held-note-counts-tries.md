# F17 — the held note counts tries, not ticks

## .the fork

the delivered held alert reads `(held $n ticks; you were busy)`. with the backoff, tries thin out past the third, so the try count no longer equals the ticks held.

1. say `tries`: the count the daemon holds, truthful under backoff
2. keep `ticks` and add a tick count to each outbox entry

## .taken, and why

tries (1). the outbox already counts tries; a tick field would be a new record shape for one word of a note. the string is on main, so the pr body names the change.

## .rework

clean: one word in `as_watch_alert_text_held`; three delivery snaps.

## .confidence

90%. the residue: a reader that parsed `held <n> ticks`; none found in this repo.

## .where

`git.pull.watch.alert.sh` (`as_watch_alert_text_held`); `__snapshots__/git.pull.watch.delivery.integration.test.ts.snap`

## .verdict

open
