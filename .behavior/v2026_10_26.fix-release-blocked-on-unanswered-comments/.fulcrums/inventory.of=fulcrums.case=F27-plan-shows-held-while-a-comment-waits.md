# F27 — the automerge line while a comment waits

## the fork
- A: plain `🌴 automerge unfound`, no tail
- B: `🌴 automerge unfound — <the cause>`, a tail that repeats why the release stops
- C: main's `automerge unfound (use --apply to add)`, an invite beside a refusal

## taken: A
the `💬` count and the refusal already name the cause. a tail on the automerge line says it a third time. C invites an act the gate refuses.

the automerge line says what automerge is, no more. two cases keep a tail, since each says what no other line does:
- `automerge disabled [removed] — N comment(s) unanswered`: this run turned automerge off
- `automerge enabled [found] — github will merge past N comment(s) unanswered once checks pass`: plan, automerge still on

## rework: clean
one case in `print_automerge_status`; snapshots re-run.

## confidence: ruled

## where
`git.release/output.sh` `print_automerge_status` · `git.release._.emit_transport_status.sh` `as_automerge_display` · p9 case1 [t0], [t3], [t4], case8

## verdict
ruled by the commander: A, plain `automerge unfound`.
