# F23: process-level claims stay asserted, not snapshotted; snapshot masks stay

- fork: add snapshots to [case14][t1] (busybox slow path), [case15] (detached child), [case13][t0] stderr; and strip `__xN__`, `(PID)`, `process group 1` from pinned output — or hold
- taken: hold. [case14][t1] and [case15] claim process facts (which fuse ran, which process outlives the cut, how long the pipe stays open); a render snapshot proves none of them, and their renders are the [case2]/[case7] cut, already snapshotted on both streams. `__xN__` (a run of spinner ticks), `(PID)` (a live pid) and the group number are the sanitizer's masks of values that change every run; unmasked, the snapshot would flake, so the mask is what makes the pin stable
- rework: clean. a snapshot is one `then` per case
- confidence: 85%
- where: `git.repo.test.bound.integration.test.ts` [case13]-[case15], `sanitizeOutput`
- verdict: disputed at verification review (i005 r010, r011)
