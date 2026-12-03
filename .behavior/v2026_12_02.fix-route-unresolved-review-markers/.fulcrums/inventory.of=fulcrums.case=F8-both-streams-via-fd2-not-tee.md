# F8 — a refusal reaches stderr via fd 2, not `tee /dev/stderr`

- **the fork**: `rule.require.skill-output-streams` shows `| tee /dev/stderr` as the pattern for "failure goes to both streams". under the test runner here, stderr is a socket: `tee: /dev/stderr: No such device or address`. with `pipefail`, every refusal exited 1 (malfunction) instead of 2 (constraint). a guard judge spawned with a socket stderr would see the same
- **taken**: `print_to_both_streams` in `declapract.upgrade/output.sh` — reads stdin, prints it, and writes it again with `>&2`. a write to an open fd never opens a path, so it works on a pipe, a tty, or a socket. the rule's outcome (both streams) is met; only its example pattern is not used
- **rework**: clean — one helper, two call sites in `markers.sh`
- **confidence**: 88%. the open question is whether the rule's example should change for every skill; that is a followup, not this route's scope (dream caught)
- **where**: `src/domain.roles/mechanic/skills/declapract.upgrade/{output,markers}.sh`
- **verdict**: open
