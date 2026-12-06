#!/usr/bin/env bash
######################################################################
# .what = init subcommand for declapract.upgrade skill
#
# .why  = creates route with stones/guards for structured workflow
#         no .sh files copied - exec logic stays in skill
#
# prereqs:
#   - declapract.use.yml exists
#
# guarantee:
#   ✔ creates route at .route/v$isodate.declapract.upgrade/
#   ✔ on a branch already bound to an upgrade route, refreshes that
#     route in place: new stones + guards land, extant files are
#     overwritten from the templates, each file is named by its fate
#   ✔ copies only .stone and .guard files (no .sh)
#   ✔ binds route to current branch
#   ✔ fail-fast on any error
######################################################################

# note: this file is sourced by declapract.upgrade.sh
# SKILL_DIR and output fns are already available

######################################################################
# check prerequisites
######################################################################

PROJECT_ROOT="$PWD"
CONFIG_FILE="$PROJECT_ROOT/declapract.use.yml"

# check declapract.use.yml exists
if [[ ! -f "$CONFIG_FILE" ]]; then
  print_error "not a declapract repo"
  echo ""
  echo "   $CONFIG_FILE not found"
  echo ""
  echo "   run \`npx declapract init\` first"
  exit 2
fi

TEMPLATES_DIR="$SKILL_DIR/declapract.upgrade/templates"

# reject if no branch can be read: outside a git repo, or before a first commit
BRANCH_CURRENT=""
BRANCH_CURRENT=$(git rev-parse --abbrev-ref HEAD) || {
  {
    print_turtle_header "bummer dude..."
    echo "✋ ConstraintError: could not read the current branch"
    echo "   ├─ cwd: $PROJECT_ROOT"
    echo "   └─ fix: open a shell in a git repo with at least one commit, then re-run"
    echo "      └─ rhx declapract.upgrade init"
  } | print_to_both_streams
  exit 2
}

######################################################################
# transformers
######################################################################

# .what = the template file names in route order: each stone, then its guard
# usage: get_all_template_names templates_dir=<dir>
get_all_template_names() {
  local templates_dir=""
  local "$@"
  local stone_file stone_name
  for stone_file in "$templates_dir"/*.stone; do
    stone_name="$(basename "$stone_file")"
    echo "$stone_name"
    if [[ -f "$templates_dir/${stone_name%.stone}.guard" ]]; then
      echo "${stone_name%.stone}.guard"
    fi
  done
}

# .what = the bound upgrade route, relative to the project root; empty if none
# .why  = only an upgrade route that exists may be refreshed in place;
#         any other bind (or `not bound`) leads to a fresh route
# usage: get_one_route_bound bind_output=<rhx route.bind.get stdout> project_root=<dir>
get_one_route_bound() {
  local bind_output="" project_root=""
  local "$@"
  local bind_path
  bind_path="$(printf '%s\n' "$bind_output" | grep '^bound to: ' || true)"
  bind_path="${bind_path#bound to: }"
  bind_path="${bind_path%/}"
  bind_path="${bind_path#"$project_root"/}"
  if [[ ! "$bind_path" =~ ^\.route/v[0-9]{4}_[0-9]{2}_[0-9]{2}\.declapract\.upgrade$ ]]; then
    return 0
  fi
  if [[ ! -d "$project_root/$bind_path" ]]; then
    return 0
  fi
  echo "$bind_path"
}

# .what = the label for the files a refresh left as they were
# .why  = "other" only reads true when some file was added or overwritten
# usage: as_unchanged_label count_unchanged=<n> count_moved=<n>
as_unchanged_label() {
  local count_unchanged="" count_moved=""
  local "$@"
  if [[ "$count_moved" -eq 0 ]]; then
    echo "all $count_unchanged stones and guards"
    return 0
  fi
  if [[ "$count_unchanged" -eq 0 ]]; then
    echo "none"
    return 0
  fi
  echo "$count_unchanged other stones and guards"
}

mapfile -t TEMPLATE_NAMES < <(get_all_template_names templates_dir="$TEMPLATES_DIR")

######################################################################
# find the bound upgrade route, if any
######################################################################

ROUTE_BOUND=""
if [[ "${SKIP_ROUTE_BIND:-}" != "1" ]]; then
  # a failed bind read is a fault, never "not bound": a silent fall-through
  # would leave the bound route stale and add a second route beside it
  BIND_EXIT=0
  BIND_OUTPUT=$(rhx route.bind.get) || BIND_EXIT=$?
  if [[ "$BIND_EXIT" -ne 0 ]]; then
    {
      print_turtle_header "bummer dude..."
      echo "💥 MalfunctionError: could not read the route bind (exit $BIND_EXIT)"
      echo "   ├─ cwd: $PROJECT_ROOT"
      echo "   └─ fix: run the read alone to see its fault, then re-run init"
      echo "      ├─ rhx route.bind.get"
      echo "      └─ rhx declapract.upgrade init"
    } | print_to_both_streams
    exit 1
  fi

  # an output that reads neither `bound to:` nor `not bound` is unreadable, never "not bound"
  if ! printf '%s\n' "$BIND_OUTPUT" | grep -qE '^(bound to: |not bound)'; then
    {
      print_turtle_header "bummer dude..."
      echo "💥 MalfunctionError: could not read the route bind (unknown output)"
      echo "   ├─ cwd: $PROJECT_ROOT"
      echo "   └─ fix: run the read alone to see what it says, then re-run init"
      echo "      ├─ rhx route.bind.get"
      echo "      └─ rhx declapract.upgrade init"
    } | print_to_both_streams
    exit 1
  fi
  ROUTE_BOUND="$(get_one_route_bound bind_output="$BIND_OUTPUT" project_root="$PROJECT_ROOT")"
fi

######################################################################
# refresh the bound route in place
######################################################################

if [[ -n "$ROUTE_BOUND" ]]; then
  FILES_ADDED=()
  FILES_OVERWRITTEN=()
  FILES_MOVED_COUNT=0
  FILES_UNCHANGED_COUNT=0
  for name in "${TEMPLATE_NAMES[@]}"; do
    target="$ROUTE_BOUND/$name"
    if [[ ! -f "$target" ]]; then
      cp -f "$TEMPLATES_DIR/$name" "$target"
      FILES_ADDED+=("$name")
      FILES_MOVED_COUNT=$((FILES_MOVED_COUNT + 1))
      continue
    fi
    if cmp -s "$TEMPLATES_DIR/$name" "$target"; then
      FILES_UNCHANGED_COUNT=$((FILES_UNCHANGED_COUNT + 1))
      continue
    fi
    cp -f "$TEMPLATES_DIR/$name" "$target"
    FILES_OVERWRITTEN+=("$name")
    FILES_MOVED_COUNT=$((FILES_MOVED_COUNT + 1))
  done

  print_turtle_header "righteous! this route rides the new template"
  print_tree_start "declapract.upgrade init"
  print_tree_branch "route" "$ROUTE_BOUND/"
  print_tree_branch "bound" "this branch, so refreshed in place"
  # `${arr[@]+"${arr[@]}"}` expands an empty list to no args; a bare
  # "${arr[@]}" is an unbound error under `set -u` before bash 4.4
  print_tree_list label="added" is_last="false" -- ${FILES_ADDED[@]+"${FILES_ADDED[@]}"}
  print_tree_list label="overwritten" is_last="false" -- ${FILES_OVERWRITTEN[@]+"${FILES_OVERWRITTEN[@]}"}
  UNCHANGED_LABEL="$(as_unchanged_label \
    count_unchanged="$FILES_UNCHANGED_COUNT" \
    count_moved="$FILES_MOVED_COUNT")"
  print_tree_branch "unchanged" "$UNCHANGED_LABEL" "true"
  echo ""
  echo "🥥 did you know?"
  echo "   ├─ passed stones stay passed; a new stone reopens the drive"
  echo "   ├─ a fix at a reopened stone lands after the tests passed: re-run the tests it touched"
  echo "   ├─ a guard you narrowed by hand is listed under \`overwritten\`; re-apply the narrow if it is still owed"
  echo "   └─ rhx route.drive"
  exit 0
fi

######################################################################
# instantiate a fresh route
######################################################################

ISO_DATE=$(date +%Y_%m_%d)
ROUTE_SLUG="v${ISO_DATE}.declapract.upgrade"
ROUTE_PATH=".route/${ROUTE_SLUG}"

# findsert route directory
mkdir -p "$ROUTE_PATH"

# copy only .stone and .guard files (no .sh files)
for name in "${TEMPLATE_NAMES[@]}"; do
  cp -f "$TEMPLATES_DIR/$name" "$ROUTE_PATH/"
done

######################################################################
# bind route to branch
######################################################################

# skip route.bind.set in test environments (no rhachet installed locally)
# a failed bind is a fault: an unbound route is invisible to the driver,
# and the next init would read "not bound" and add a second route
if [[ "${SKIP_ROUTE_BIND:-}" != "1" ]]; then
  BIND_SET_EXIT=0
  rhx route.bind.set --route "$ROUTE_PATH" > /dev/null || BIND_SET_EXIT=$?
  if [[ "$BIND_SET_EXIT" -ne 0 ]]; then
    {
      print_turtle_header "bummer dude..."
      echo "💥 MalfunctionError: could not bind the route to this branch (exit $BIND_SET_EXIT)"
      echo "   ├─ route: $ROUTE_PATH/ (created, not bound)"
      echo "   └─ fix: bind it by hand to see its fault, then drive"
      echo "      └─ rhx route.bind.set --route $ROUTE_PATH"
    } | print_to_both_streams
    exit 1
  fi
fi

######################################################################
# output turtle vibes
######################################################################

print_turtle_header "radical!"

print_tree_start "declapract.upgrade init"
print_tree_branch "route" "$ROUTE_PATH/ ✨"
print_tree_list label="created" is_last="true" -- "${TEMPLATE_NAMES[@]}"

print_coconut "hang ten! we'll ride this in" "branch $BRANCH_CURRENT <-> route $ROUTE_PATH"
