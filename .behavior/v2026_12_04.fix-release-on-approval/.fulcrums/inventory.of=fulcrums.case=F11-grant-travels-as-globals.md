# F11: the grant travels as args and globals, one record is the cleaner shape

## .the fork

the grant of an approval reaches the gate as `--approved-by` and `--approval-cause`, the arm and the refund as `RELEASE_USES_LEFT=approval`, and the footers and the pin as `RELEASE_APPROVED_HEAD`. the run can:

- **keep the flags and globals** — each reader reads one of them, the extant meter already carries `infinite` in the same variable, and a verbatim port of #1345's read leaves its functions as they are
- **build one grant record** — `{ kind, pr, head, by, cause }` from a single read, passed to the gate, the arm, and the footers, with the count kept numeric

## .taken, why

keep the flags and globals. the record is a refactor of the meter, the arm, the refund, and the footers at once, and it would move this tree away from the functions that #1345 owns, so a rebase onto #1345 would merge a redesign instead of a copy.

## .rework, why

dirty: six sites branch on the sentinel and the record changes every one of them, with the snapshots of three suites.

## .confidence, why

70%. three reviewers asked for the record; the cost is paid once, by whichever tree lands second.

## .where

`git.release.operations.sh`, `git.release._.guard_release_meter.sh`, `git.release.sh`.

## .verdict

verdict: ruled, stands as built, by the shepherd of #16, 2026-12-30; the cleaner shape stays the caught dream: `.dream/v2026_12_04.refactor.release-grant-as-one-record.md`.
