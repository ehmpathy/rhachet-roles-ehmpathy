# F9: the name of the lifted skills' both-streams helper

## .the fork
the F3 deviation sends each refusal to stdout and stderr. `| tee /dev/stderr` fails under any node caller, so each of the 7 skills defines a helper. the house already has `emit_both "$block"` (arg form) in `git.commit/output.sh` and two hook copies.
- (a) a stdin helper, `emit_to_both_streams`: a drop-in for `| tee /dev/stderr`, one literal swap per call site
- (b) the arg form under the house name: each `echo "msg" | …` becomes `emit_both "msg"`; one name across the repo, 44 hand edits
- (c) the stdin form under the name `emit_both`: one name, two contracts (an overload)

## .taken
(a). the contract differs from `emit_both` (stdin vs arg), so a distinct name avoids the overload of (c); the brief `rule.require.skill-output-streams` shows the stdin form and points to `emit_both` for skills that source `git.commit/output.sh`.

one home per library: the five claude.tools skills source `claude.tools/output.sh`, which defines `emit_to_both_streams` once. `git.commit.uses.await` sources `git.commit/output.sh` and uses `emit_both`, as that file asks of every skill that sources it. the architect lint keeps its own copy: a role's skills never source another role's lib.

## .rework
clean: a rename within 7 files, or the 44 call-site edits of (b); no caller outside the file sees the helper.

## .confidence
75%. a reviewer may read two names for one concept as a synonym (`rule.require.ubiqlang`), though the contracts differ.

## .where
the 7 F3-deviated skills · `.agent/repo=.this/role=any/briefs/rule.require.skill-output-streams.[rule].md`

## .verdict
open
