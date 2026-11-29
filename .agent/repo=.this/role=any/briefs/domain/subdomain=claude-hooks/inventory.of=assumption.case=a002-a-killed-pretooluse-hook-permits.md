# a002 — a pretooluse hook killed at its timeout permits the call

## .claim

when a PreToolUse hook runs past the timeout it was registered with, claude code kills it and permits the tool call, as for any exit other than 2.

## .about

claude code — the harness, a third party

## .why not converted

the harness owns the timer and the kill; a hook cannot outlive it or choose how the kill reads.

## .evidence

| evidence | strength | source |
|---|---|---|
| claude code documents a per-hook timeout, and a permit for any exit other than 2 | their contract | claude code hooks reference, "timeout" and "exit codes" |
| a hook stalled past its window let its call through, under test load | a real-world check | a seat on this repo, 2026-09, under a parallel integration run |

## .blast radius

a gate that runs past its window opens: the call it was meant to refuse runs, with no refusal shown. the slower the box, the more gates open.

## .on break

| break | required response |
|---|---|
| a killed hook permits (the claim is true) | absorbed: every gate decides, and refuses on doubt, before the end of its window, so a kill never reaches a gate mid-decision |
| a killed hook blocks instead | absorbed: a gate that times out then fails closed by the harness itself |
| the registered timeout changes its unit or its default | surfaced at the next build: the window each gate counts down from must equal the window it is registered with |

## .feeds

- `a001-exit-two-blocks-a-pretooluse-call`

## .review by

2027-05-29
