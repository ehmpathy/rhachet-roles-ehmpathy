# F4: an approval spends no stamp

- fork: on approval, spend a stamp use when one exists · or spend none
- taken: spend none. the wish says the approval is "the same as `git.release.uses allow` for that pr", and `allow` spends none
- rework: clean
- confidence: 90%
- where: `git.release._.guard_release_meter.sh`, spend mode
- verdict: ruled, best guess stands (director, 2026-12-04)
