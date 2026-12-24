# F10 — the unread-status refusal rides both streams, and each caller propagates it

- **the fork**: each caller of `get_pr_status` / `get_tag_runs` writes its own `|| { echo …; return 1; }` and the refusal prints on stdout and stderr; or the refusal goes to stderr alone and each caller writes a bare `|| return 1` (r11 blocker.4, i005)
- **taken**: keep both streams, keep the per-caller propagation
  - `rule.require.skill-output-streams` (this repo) requires a failure on stdout AND stderr; on a terminal a reader sees it twice by that rule, and a log of either stream alone still has it
  - every caller propagates today, and each refusal path is clamped: `stderr-hint` cases 7-13 and 19, p9 cases 4 and 5. a caller that forgot it would turn one of those red
  - the stderr-alone read is caught as a dream with its shape: `.dream/v2026_12_01.fix.git-release-read-refusal-on-stderr-alone.md`; it touches every release render path and its snapshots, past this wish
  - the emitter's helpers (`emit_both`, `print_turtle_header`, `as_value_excerpt`) come from the output libs, which the operations file did not source before this route either; every consumer sources `output.sh` first (`git.release.sh:47-48`, `.test/infra/setupTestEnv.ts:203-204`), so the emitter adds no new dependency (r11 nitpick.4, i005)
- **rework**: clean — the dream's shape is mechanical; no later work builds on the per-caller form
- **confidence**: 75%. the residual: a future caller added with no propagation; the clamps catch only the callers that exist
- **where**: `git.release.operations.sh`, `git.release._.get_one_transport_status.sh`, `git.release._.emit_transport_watch.sh`, `git.release.sh`
- **verdict**: open; cited against enroll-verif-snapshot-blemishes nitpick.2 (the doubled refusal at a tty), 5.3 round i006
