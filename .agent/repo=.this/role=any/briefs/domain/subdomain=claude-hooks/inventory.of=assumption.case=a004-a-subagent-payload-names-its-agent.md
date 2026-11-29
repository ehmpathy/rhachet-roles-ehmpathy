# a004 — a subagent's hook payload names its agent

## .claim

claude code marks each hook payload raised from a subagent with a top-level `agent_id`, or else a top-level `transcript_path` of the form `.../subagents/agent-<id>.jsonl`; a payload from the main seat carries neither at its top level.

## .about

claude code — the harness, a third party

## .why not converted

which seat raised a request is known only to the harness; the payload is the one place it says so.

## .evidence

| evidence | strength | source |
|---|---|---|
| claude code documents the agent fields on hook input | their contract | claude code hooks reference, "common input fields" |
| subagent transcripts land under `subagents/agent-*.jsonl` in the project dir | a real-world check | `~/.claude/projects/<project>/<session>/subagents/` on this box |

## .blast radius

a subagent payload with no marker reads as the main seat: its prompt reaches a human who never spawned it, mid-task, with no context to judge it.
a main-seat payload that gains a marker reads as a subagent: its requests are denied where a human should decide.

## .on break

| break | required response |
|---|---|
| a subagent payload carries neither marker | surfaced at the first subagent prompt a human sees; the decider moves to the new marker before the next release |
| the main seat's payload gains a top-level `agent_id` | surfaced at the first main-seat deny that names a subagent |

## .feeds

- `a003-permissionrequest-reads-the-nested-decision`

## .review by

2027-05-29
