# F19 — `markers` is one verdict command; stone 2 reads its count

- **the fork**: a reviewer (i005: enroll-impl-arch-defects) notes stone 2 runs `markers` as a count, where it exits 2 with a `ConstraintError` header. (a) one command, a verdict; stone 2 says the exit 2 there is the count, as shipped · (b) a list mode that exits 0, beside a judge mode the guard selects
- **taken**: (a)
- **why**:
  - stone 2 is the only reader that wants a count; both guards want the verdict. one contract keeps the judge and the human on the same output, so what stone 2 shows is what `3.0` will refuse on
  - a mode flag is a second contract to keep in step with the first, for one stone's read
  - the stone-2 line names the exit as expected, so the read is not a surprise; the count is the `reason:` line
  - the i006 reviewer names the safe shape if a list mode is wanted: the judge stays the default, and `--list` (exit 0) is opt-in for stone 2. no list mode exists, so no path fails open today; the reviewer grades it `[blocker][better]`, a guarded trap with no shipped harm
- **rework**: clean — a `--list` flag inside `markers.sh` and one stone line
- **confidence**: 75% — a reviewer reads prose that explains an exit as a smell, and a list mode would remove it
- **where**: `skills/declapract.upgrade/markers.sh`; `templates/2.detect.hazards.stone` step 4
- **verdict**: —
