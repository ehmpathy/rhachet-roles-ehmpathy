# a001 — exit 2 blocks a pretooluse call; every other exit permits it

## .claim

claude code blocks a tool call when its PreToolUse hook exits 2, shows the hook's stderr to the clone, and permits the call on any other exit.

## .about

claude code — the harness, a third party

## .why not converted

the harness reads the exit code, not us; no parse on our side can change how it reads one.

## .evidence

| evidence | strength | source |
|---|---|---|
| claude code documents exit 2 as the block code for PreToolUse | their contract | claude code hooks reference, "exit code 2 behavior" |
| every refusal a seat meets in a live session lands as a block, with the hook's text shown | a real-world check | each session on this repo |

## .blast radius

a harness that reads exit 2 as a permit lets every refused command run: every gate of the mechanic role opens at once, with no sign.

## .on break

| break | required response |
|---|---|
| exit 2 no longer blocks | surfaced at the next refusal a clone or human sees run; every gate is treated as open until a new block code is adopted |
| a new exit code also blocks | absorbed: the hooks emit only 0 and 2 |

## .feeds

- `a002-a-killed-pretooluse-hook-permits` — its peer: the gates fail closed only through exit 2

## .review by

2027-05-29
