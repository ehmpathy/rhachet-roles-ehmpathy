#!/usr/bin/env bash
######################################################################
# .what = build the json a PermissionRequest hook prints as its decision
#
# .why  = the decider printed its decision from two hand-built strings; one
#         dropped the quotes and backslashes of its reason, the other put its
#         message in raw. valid json rested on convention. one builder, one
#         escape, every emit site
#
# guarantee:
#   - every value is escaped as a json string, never altered: `"` → `\"`, `\` → `\\`,
#     newline, return, tab, backspace, and form feed by name; other control chars as \u00XX
#   - pure bash: no fork, so the decision stays off the critical path's cost
#
# .note = sourced, never run
######################################################################

# .what = escape one value as the body of a json string; result in JSON_STRING_ESCAPED
# .note = a result var, never a subshell: `$( )` would fork on every decision
as_json_string_escaped() {
  local value="$1" out="" char code i
  value="${value//\\/\\\\}"
  value="${value//\"/\\\"}"
  value="${value//$'\n'/\\n}"
  value="${value//$'\r'/\\r}"
  value="${value//$'\t'/\\t}"
  value="${value//$'\b'/\\b}"
  value="${value//$'\f'/\\f}"
  # any other control char: a walk only when one is present, so the common case pays naught
  if [[ "$value" == *[$'\x01'-$'\x1f']* ]]; then
    for (( i = 0; i < ${#value}; i++ )); do
      char="${value:i:1}"
      if [[ "$char" == [$'\x01'-$'\x1f'] ]]; then
        printf -v code '%d' "'$char"
        printf -v char '\\u%04x' "$code"
      fi
      out+="$char"
    done
    value="$out"
  fi
  JSON_STRING_ESCAPED="$value"
}

# .what = print one PermissionRequest decision as one json line
# .note = named args: `behavior=` (allow | deny), `reason=` (optional; the top-level
#         reasoning field claude code reads), `message=` (optional, read by the brain
#         on a deny), `interrupt=` (optional, true | false)
emit_permission_decision() {
  local behavior="" reason="" message="" interrupt=""
  local "$@"
  local decision tail=""
  as_json_string_escaped "$behavior"
  decision="\"behavior\":\"$JSON_STRING_ESCAPED\""
  if [[ -n "$message" ]]; then
    as_json_string_escaped "$message"
    decision+=",\"message\":\"$JSON_STRING_ESCAPED\""
  fi
  [[ "$interrupt" == true || "$interrupt" == false ]] && decision+=",\"interrupt\":$interrupt"
  if [[ -n "$reason" ]]; then
    as_json_string_escaped "$reason"
    tail=",\"reasoning\":\"$JSON_STRING_ESCAPED\""
  fi
  printf '%s\n' "{\"hookSpecificOutput\":{\"hookEventName\":\"PermissionRequest\",\"decision\":{$decision}$tail}}"
}
