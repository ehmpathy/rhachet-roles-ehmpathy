#!/usr/bin/env bash
######################################################################
# .what = turtle vibes output for declapract.upgrade skill
#
# .why  = consistent, fun output format for route instantiation
#
# usage:
#   source output.sh
#   print_turtle_header "radical!"
#   print_tree_start "declapract.upgrade"
#   print_tree_branch "route" ".route/v2026_03_13.declapract.upgrade/ ✨"
#   print_coconut "hang ten! we'll ride this in"
######################################################################

# print turtle emoji + phrase
# usage: print_turtle_header "radical!"
print_turtle_header() {
  local phrase="$1"
  echo "🐢 $phrase"
  echo ""
}

# print tree root with shell emoji
# usage: print_tree_start "declapract.upgrade"
print_tree_start() {
  local command="$1"
  echo "🐚 $command"
}

# print tree branch (has children)
# usage: print_tree_branch "route" ".route/v2026_03_13.declapract.upgrade/ ✨" [is_last]
print_tree_branch() {
  local key="$1"
  local value="$2"
  local is_last="${3:-false}"
  if [[ "$is_last" == "true" ]]; then
    echo "   └─ $key: $value"
  else
    echo "   ├─ $key: $value"
  fi
}

# print tree leaf (no children, with value)
# usage: print_tree_leaf "1.upgrade.invoke.stone" "" [prefix] [is_last]
print_tree_leaf() {
  local key="$1"
  local value="${2:-}"
  local prefix="${3:-   │  }"
  local is_last="${4:-false}"
  if [[ -n "$value" ]]; then
    if [[ "$is_last" == "true" ]]; then
      echo "${prefix}└─ $key $value"
    else
      echo "${prefix}├─ $key $value"
    fi
  else
    if [[ "$is_last" == "true" ]]; then
      echo "${prefix}└─ $key"
    else
      echo "${prefix}├─ $key"
    fi
  fi
}

# print simple tree item (just a label, no value)
# usage: print_tree_item "created" [is_last]
print_tree_item() {
  local label="$1"
  local is_last="${2:-false}"
  if [[ "$is_last" == "true" ]]; then
    echo "   └─ $label"
  else
    echo "   ├─ $label"
  fi
}

# print a labeled list as a branch with one child per item
# usage: print_tree_list label="added" is_last="false" -- "a.stone" "a.guard"
print_tree_list() {
  local label="" is_last=""
  while [[ $# -gt 0 && "$1" != "--" ]]; do
    local "$1"
    shift
  done
  shift
  local branch="├─"
  local indent="   │  "
  if [[ "$is_last" == "true" ]]; then
    branch="└─"
    indent="      "
  fi
  echo "   $branch $label"

  # an empty list is read via $#, never as an array: bash < 4.4 treats an
  # empty array as unbound under `set -u`
  if [[ $# -eq 0 ]]; then
    print_tree_leaf "(none)" "" "$indent" "true"
    return
  fi
  local items=("$@")
  local i item_is_last
  for i in "${!items[@]}"; do
    item_is_last="false"
    if [[ "$i" -eq $((${#items[@]} - 1)) ]]; then
      item_is_last="true"
    fi
    print_tree_leaf "${items[$i]}" "" "$indent" "$item_is_last"
  done
}

# print coconut footer with message and optional dimmed bound info
# usage: print_coconut "hang ten! we'll ride this in" "branch main <-> route .route/..." [dimmed]
print_coconut() {
  local message="$1"
  local bound="${2:-}"
  echo ""
  echo "🥥 $message"
  if [[ -n "$bound" ]]; then
    # \033[2m = dim, \033[0m = reset
    echo -e "   └─ \033[2m$bound\033[0m"
  fi
}

# copy stdin to both stdout and stderr
# .note = writes to fd 2 directly; `tee /dev/stderr` fails when stderr
#         is a socket (ENXIO), which would turn a refusal into a malfunction
# usage: { ...; } | print_to_both_streams
print_to_both_streams() {
  local content
  content="$(cat)"
  printf '%s\n' "$content"
  printf '%s\n' "$content" >&2
}

# print error message
# usage: print_error "not a declapract repo"
print_error() {
  local message="$1"
  echo "🐢 bummer dude"
  echo ""
  echo "   └─ error: $message"
}

# print blocker message for exec failure
# usage: print_exec_blocker
print_exec_blocker() {
  echo "🐢 bummer dude..."
  echo ""
  echo "🐚 declapract.upgrade exec"
  echo "   └─ ⛔ BLOCKER: upgrade failed"
  echo ""
  echo "   see brief: howto.fix-declapract-upgrade-failures"
  echo ""
  echo "   do NOT proceed to next stone. fix this failure first."
}
