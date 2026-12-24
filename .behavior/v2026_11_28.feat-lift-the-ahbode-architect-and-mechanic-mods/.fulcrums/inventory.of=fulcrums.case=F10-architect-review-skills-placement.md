# F10: where architect's newly linked review skills boot

## .the fork
the declared `skills/` dir (owed so `rhx domain.operations.lint` works) also links architect's extant `skills/review/`: `review.by.sh`, 5 rubrics, `output.sh`. architect linked sits at 99% of 15,000.
- (a) all unclaimed, so they land in `<also>`, as mechanic's do: linked rose to 14,929, a hair under the cap
- (b) `review.by` at `skills.ref`; rubrics and `output.sh` under `skills.not`: the entry point is in view, the fan-out targets are not
- (c) all under `skills.not`: cheapest, but `review.by` vanishes from the boot

## .taken
(b). `review.by` is the one call a reader makes (`rhx review.by --role architect`); it fans out to the rubrics itself, and `output.sh` is a sourced lib, never a run target. `not:` leaves each still runnable: `rhx review.by --repo ehmpathy --role architect --help` starts after the edit. linked lands at 14,839.

## .rework
clean: a move between `ref`, `not:`, and unclaimed in `boot.yml`.

## .confidence
80%. a reviewer may want each rubric in view for a single-rubric run, at the cost of the cap.

## .where
`src/domain.roles/architect/boot.yml` (`skills`) · `src/domain.roles/architect/getArchitectRole.ts`

## .verdict
open
