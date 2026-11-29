# a003 — the permissionrequest hook's decision is read from its nested shape

## .claim

claude code reads a PermissionRequest hook's verdict from `hookSpecificOutput.decision.behavior` (`allow` or `deny`), with `hookEventName` set to `PermissionRequest`, and treats empty stdout as no decision: the prompt reaches the human.

## .about

claude code — the harness, a third party

## .why not converted

the shape is the harness's input, not ours; we can only emit it and observe its effect.

## .evidence

| evidence | strength | source |
|---|---|---|
| claude code documents the nested PermissionRequest decision | their contract | claude code hooks reference, "PermissionRequest decision control" |
| an allow verdict in this shape suppressed the prompt, by hand, on claude-cli 2.1.87 | a real-world check | a live session, recorded in the decider's header |

## .blast radius

a schema the harness no longer reads ignores every decision: each auto-allow turns back into a human prompt, and each auto-deny of a subagent lands on a human who never spawned it.

## .on break

| break | required response |
|---|---|
| the harness ignores the nested decision | surfaced at the first prompt a human sees for a command the decider allows; the decider moves to the new shape before the next release |
| the harness renames `behavior` values | surfaced the same way |

## .feeds

- `a004-a-subagent-payload-names-its-agent` — the subagent deny reaches the harness only through this shape

## .review by

2027-05-29
