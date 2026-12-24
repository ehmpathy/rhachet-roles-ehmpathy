# F15 — the rerun-landed count needs no per-transport reset

## .the fork

- **a.** keep one run-wide `RERUN_LANDED_COUNT`, read by the `--retry` hint
- **b.** reset it at the start of each transport's retry render, or track a count per transport

## .taken

a. the hint reads the count at most once per run. a red transport returns 2; under `--retry` alone the caller exits at once (`git.release.sh:771-776`), so no second transport renders. under `--retry` with `--watch` or `--apply`, the hint branch is skipped (`emit_transport_status.sh:195`). so no transport can read a count another transport fed.

## .rework

clean: one reset line at the top of the retry render.

## .confidence

85%. the doubt: a future change that lets `--retry` alone walk on past a red transport would make the count carry; the reset would then be owed.

## .where

`src/domain.roles/mechanic/skills/git.release/git.release.sh:70`, `git.release._.emit_transport_status.sh:196`.

## .verdict

open; disputed against ergo-acceptance-journey-coverage nitpick.1, 5.3 round i002.
