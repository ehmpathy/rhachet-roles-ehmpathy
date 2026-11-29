#!/usr/bin/env bash
######################################################################
# .what = turtle vibes output functions for git.package.install
#
# .why  = one treestruct shape for every outcome of the verb:
#         a 🐢 vibe line, a blank line, the 🐚 frame, a refusal last
#
# usage:
#   source output.sh
#   print_turtle_header "righteous!"
#   print_tree_start "git.package.install"
#   print_tree_leaf "mode" "apply"
######################################################################

# output stream: "stdout" for success, "both" for a refusal
# .why = rule.require.skill-output-streams: a refusal rides stdout and stderr
OUTPUT_STREAM="stdout"

# echo to the chosen stream(s)
_echo() {
  echo "$@"
  if [[ "$OUTPUT_STREAM" == "both" ]]; then
    echo "$@" >&2
  fi
}

# print turtle emoji + phrase, then a blank line
print_turtle_header() {
  _echo "🐢 $1"
  _echo ""
}

# print tree root with shell emoji
print_tree_start() {
  _echo "🐚 $1"
}

# the branch glyph: └─ for the last child, ├─ for all others
# usage: as_branch_glyph [is_last]
as_branch_glyph() {
  [[ "${1:-false}" == "true" ]] && { echo "└─"; return 0; }
  echo "├─"
}

# print a branch at depth 1
# usage: print_tree_branch "label" [is_last]
print_tree_branch() {
  _echo "   $(as_branch_glyph "${2:-false}") $1"
}

# print a key: value leaf at depth 1
# usage: print_tree_leaf "key" "value" [is_last]
print_tree_leaf() {
  _echo "   $(as_branch_glyph "${3:-false}") $1: $2"
}

# print a line at depth 2
# usage: print_nested "label" [parent_is_last] [is_last]
print_nested() {
  local prefix="   │  "
  [[ "${2:-false}" == "true" ]] && prefix="      "
  _echo "${prefix}$(as_branch_glyph "${3:-true}") $1"
}

# print a line at depth 3, under a last depth-1 branch
# usage: print_nested_deep "label" [parent_is_last] [is_last]
print_nested_deep() {
  local prefix="      │  "
  [[ "${2:-false}" == "true" ]] && prefix="         "
  _echo "${prefix}$(as_branch_glyph "${3:-true}") $1"
}

# print a constraint the caller fixes, as the last branch
print_constraint() {
  _echo "   └─ ✋ ConstraintError: $1"
}

# print a malfunction the caller did not cause, as the last branch
print_malfunction() {
  _echo "   └─ 💥 MalfunctionError: $1"
}
