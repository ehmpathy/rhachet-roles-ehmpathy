#!/usr/bin/env bash
######################################################################
# .what = PreToolUse hook to forbid EnterWorktree and AskUserQuestion
#
# .why  = each parks or moves a seat that may run unattended:
#         - EnterWorktree moves this seat, its cwd and its hooks, into
#           another tree mid-run
#         - AskUserQuestion opens a modal that waits on a human, who may
#           be hours away from an unattended seat
#
# usage:
#   registered in getMechanicRole.ts, matcher "EnterWorktree|AskUserQuestion"
#
# guarantee:
#   ✔ blocks EnterWorktree and AskUserQuestion (exit 2), the fix named
#   ✔ any other tool reaches it only by a registration defect: it fails
#     closed with a MalfunctionError (exit 2), since it guards forbidden tools
#   ✔ empty stdin, or stdin with no tool name, fails closed too, and names
#     that cause, never a registration defect
#   ✔ builtins only: reads the tool name from stdin, starts no process
######################################################################

set -uo pipefail

# write one message to both streams (rule.require.skill-output-streams)
emit_both() {
  printf '%s\n' "$1" || true
  printf '%s\n' "$1" >&2 || true
}

# fail closed on a crash: claude code reads any PreToolUse exit but 2 as a permit
trap '' PIPE
trap 'hook_exit=$?; if [[ $hook_exit -ne 0 && $hook_exit -ne 2 ]]; then emit_both "💥 MalfunctionError: ${0##*/} crashed (exit $hook_exit); the tool call stays blocked"; exit 2; fi' EXIT

# read the tool name from stdin, with builtins alone
STDIN_INPUT=""
IFS= read -r -d '' STDIN_INPUT || true
TOOL_NAME=""
RE_TOOL='"tool_name"[[:space:]]*:[[:space:]]*"([A-Za-z0-9_.-]+)"'
[[ "$STDIN_INPUT" =~ $RE_TOOL ]] && TOOL_NAME="${BASH_REMATCH[1]}"

# no input, or input with no tool name: a harness fault, never a registration defect
if [[ -z "${STDIN_INPUT//[[:space:]]/}" ]]; then
  emit_both "💥 MalfunctionError: ${0##*/} received no input via stdin; the call stays blocked

🥥 did you know?
   └─ claude code pipes a PreToolUse payload on stdin; rerun the call, and if it repeats, the harness sends none: report it"
  exit 2
fi
if [[ -z "$TOOL_NAME" ]]; then
  emit_both "💥 MalfunctionError: ${0##*/} could not read a tool_name from its input; the call stays blocked

🥥 did you know?
   └─ the payload is not the PreToolUse json it expects; rerun the call, and if it repeats, report the payload shape"
  exit 2
fi

case "$TOOL_NAME" in
  EnterWorktree)
    emit_both '✋ ConstraintError: EnterWorktree is forbidden to the mechanic
   └─ why: it moves this seat, its cwd and its hooks, into another tree

🥥 did you know?
   ├─ hand the work to a crew in its own tree
   └─ rhx clone --help'
    ;;
  AskUserQuestion)
    emit_both '✋ ConstraintError: AskUserQuestion is forbidden to the mechanic
   └─ why: its modal parks the seat until a human answers, and an unattended seat waits for hours

🥥 did you know?
   ├─ ask in plain chat text: name the question and its options in your reply
   └─ carry on with the work that does not wait on the answer'
    ;;
  *)
    emit_both "💥 MalfunctionError: ${0##*/} names no tool it knows (tool: '${TOOL_NAME}'); the call stays blocked

🥥 did you know?
   └─ register it for EnterWorktree or AskUserQuestion only"
    ;;
esac
exit 2
