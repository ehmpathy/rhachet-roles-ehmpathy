#!/usr/bin/env bash
######################################################################
# .what = PreToolUse hook to forbid EnterPlanMode
#
# .why  = externalize plans for observable and durable reuse.
#         plan mode produces nothing tangible. instead, agents
#         should produce plan artifacts that are:
#         - observable in code review
#         - durable across sessions
#         - reusable by other agents
#
# usage:
#   configure in .claude/settings.json under hooks.PreToolUse
#   matcher: "EnterPlanMode"
#
# guarantee:
#   ✔ always blocks EnterPlanMode (exit 2)
#   ✔ directs agent to produce plan artifacts instead
#   ✔ fail-fast on empty stdin
#   ✔ a block costs one process and no fork (3 starts, 4 forks before;
#     rhx measure.hook.starts on an EnterPlanMode call)
######################################################################

set -euo pipefail

# fail closed on a crash: claude code reads any PreToolUse exit but 2 as a permit, so an unbound
# var or a failed command would otherwise open this gate in silence
# .note = each write is guarded and SIGPIPE ignored, so a closed stream cannot stop the exit 2
trap '' PIPE
trap 'hook_exit=$?; if [[ $hook_exit -ne 0 && $hook_exit -ne 2 ]]; then hook_crash="💥 MalfunctionError: ${0##*/} crashed (exit $hook_exit); the tool call stays blocked — retry once; if it recurs, report the defect to the ehmpathy mechanic role repo"; printf "%s\n" "$hook_crash" || true; printf "%s\n" "$hook_crash" >&2 || true; exit 2; fi' EXIT

# consume stdin (required by hook protocol) with a builtin; cut the end newlines, as $(cat) did
STDIN_INPUT=""
IFS= read -r -d '' STDIN_INPUT || true
STDIN_INPUT="${STDIN_INPUT%"${STDIN_INPUT##*[!$'\n']}"}"

# failfast: no input means the hook protocol broke
if [[ -z "$STDIN_INPUT" ]]; then
  echo "✋ ConstraintError: PreToolUse hook received no input via stdin" >&2
  exit 2
fi

# extract tool name
# .note = fast head: the compact `"tool_name":"EnterPlanMode"` names the block with no jq fork.
#         that text nested inside tool_input reads as a block here where jq reads only the
#         top-level key; the matcher admits EnterPlanMode calls alone, so no real call differs.
#         MECHANIC_HOOK_FAST_HEAD=off skips the head
TOOL_NAME=""
if [[ "${MECHANIC_HOOK_FAST_HEAD:-on}" != off && "$STDIN_INPUT" == *'"tool_name":"EnterPlanMode"'* ]]; then
  TOOL_NAME="EnterPlanMode"
fi
# a failed jq read (absent, killed, or a payload it cannot parse) blocks: an empty name would permit
if [[ -z "$TOOL_NAME" ]]; then
  TOOL_NAME=$(printf '%s' "$STDIN_INPUT" | jq -r '.tool_name // empty' 2>&1) || {
    jq_fault="💥 MalfunctionError: ${0##*/} could not read the tool name with jq; the tool call stays blocked
   └─ jq said: ${TOOL_NAME:-naught}"
    printf '%s\n' "$jq_fault" || true
    printf '%s\n' "$jq_fault" >&2 || true
    exit 2
  }
fi

# only block EnterPlanMode
if [[ "$TOOL_NAME" != "EnterPlanMode" ]]; then
  exit 0
fi

# block with guidance
{
  echo ""
  echo "✋ ConstraintError: EnterPlanMode is forbidden."
  echo ""
  echo "externalize your plans instead, for observable and durable reuse."
  echo ""
  echo "  .where"
  echo "    if a .behavior is already bound to your branch, use it."
  echo "    otherwise, write your plan to your notes directory:"
  echo ""
  echo "    .agent/.notes/\$date.\$slug/plans/\$plan-name.md"
  echo ""
  echo "  .example"
  echo "    .agent/.notes/2026-02-07.refactor-auth/plans/approach.md"
  echo ""
  echo "  .how"
  echo "    1. write your plan as a durable artifact"
  echo "    2. if the human triggered the need for a plan:"
  echo "       - ask the human to review before you proceed"
  echo "    3. if you alone triggered the want for a plan:"
  echo "       - proceed with implementation"
  echo ""
} >&2
exit 2
