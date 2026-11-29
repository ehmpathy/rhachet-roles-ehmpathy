#!/usr/bin/env bash
######################################################################
# .what = run repo tests with turtle vibes summary and log capture
#
# .why  = enables lint enforcement in hooks:
#         - exit code 2 forces brain to address defects
#         - summary output saves tokens (details in log file)
#         - consistent vibes across mechanic skills
#
# usage:
#   git.repo.test.sh --what types                     # run type check
#   git.repo.test.sh --what format                    # run format check
#   git.repo.test.sh --what lint                      # run lint check
#   git.repo.test.sh --what unit                      # preview matched files (plan mode default)
#   git.repo.test.sh --what unit --mode apply         # run unit tests
#   git.repo.test.sh --what integration --mode apply  # run integration tests
#   git.repo.test.sh --what acceptance --against local --env test --mode apply   # run against local server
#   git.repo.test.sh --what acceptance --against cloud --env prep --mode apply   # run against deployed prep
#   git.repo.test.sh --what all --mode apply          # run all test types
#   git.repo.test.sh --what unit --scope 'invoice'    # filter by file path
#   git.repo.test.sh --what unit --scope 'path://src/domain' # match file path only
#   git.repo.test.sh --what unit --scope 'name://should return' # match test name only
#   git.repo.test.sh --what unit --scope getAllLeads --scope case3  # stack scopes
#   git.repo.test.sh --what unit --mode apply --resnap     # update snapshots
#   git.repo.test.sh --what unit --mode apply --thorough   # run full suite
#   git.repo.test.sh --what integration --mode apply --env prep  # unlock keyrack for prep, set CONFIG=prep
#   git.repo.test.sh --what unit --mode apply --timeout 120  # narrow the bound
#
# bound: 420s for the whole call (also the max), or a lower --timeout <secs>;
#   past it: "woah, too slow", exit 2
#
# acceptance requires --against local|cloud and --env test|prep|prod
#   (cloud + prod = smoke test; cloud + test is invalid, test is not deployed)
#
# mode: plan (default) previews matched files; apply runs tests
#
# scope patterns:
#   'foo'           - match file path (default)
#   'path://foo'    - match file path (explicit)
#   'name://foo'    - match test/describe name (jest --testNamePattern)
#   (multiple --scope flags stack together)
#
# best practice: start narrow (--scope path://myfeature --scope name://case3),
#   widen one scope at a time, and run the full suite (no --scope) last
#
# guarantee:
#   - logs raw output to .log/role=mechanic/skill=git.repo.test/what=${WHAT}/
#   - auto keyrack unlock for integration/acceptance
#   - exit 0 = passed, exit 1 = malfunction, exit 2 = constraint
######################################################################
set -euo pipefail

# disable ANSI colors so we can parse jest output (e.g., "Tests:" lines)
export FORCE_COLOR=0

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# source shared output operations
CLAUDE_TOOLS_DIR="$SCRIPT_DIR/../claude.tools"
source "$CLAUDE_TOOLS_DIR/output.sh"

# source bound operations (run_bounded, stop_bounded_run, is_bound_valid, get_bound_label)
source "$SCRIPT_DIR/git.repo.test.operations.sh"

######################################################################
# helper: emit to both stdout and stderr
# usage: emit_to_both <<'EOF'
#   content here
# EOF
# or: generate_content | emit_to_both
######################################################################
emit_to_both() {
  local content
  content=$(cat)
  echo "$content"      # stdout
  echo "$content" >&2  # stderr
}

######################################################################
# helper: format scope array for display
# - normalizes bare scopes to path:// prefix
# - joins with ", " separator
######################################################################
format_scope_display() {
  local -a scopes=("$@")
  local -a normalized=()
  for scope in "${scopes[@]}"; do
    if [[ "$scope" == name://* ]] || [[ "$scope" == path://* ]]; then
      normalized+=("$scope")
    else
      # bare scope treated as path filter
      normalized+=("path://$scope")
    fi
  done
  # join with ", " (IFS only uses first char, so use printf)
  local result=""
  for i in "${!normalized[@]}"; do
    if [[ $i -gt 0 ]]; then
      result+=", "
    fi
    result+="${normalized[$i]}"
  done
  echo "$result"
}

######################################################################
# constants
######################################################################
LOG_BASE=".log/role=mechanic/skill=git.repo.test"
# LOG_DIR computed after WHAT is parsed: ${LOG_BASE}/what=${WHAT}

######################################################################
# progressive output: timer in background
# prints elapsed seconds that stack (like git.release watch)
######################################################################
TIMER_PID=""

# temp file paths (must be declared before trap for set -u compatibility)
TEMP_STDOUT=""
TEMP_STDERR=""

start_timer() {
  # emit "status" parent branch once, then nested inflight lines
  echo "   ├─ status"
  echo "   │  ├─ 💤 inflight (0s)"
  (
    local start_time next_emit
    start_time=$(date +%s)
    next_emit=5  # first emit at 5s
    while true; do
      sleep 1
      local now elapsed
      now=$(date +%s)
      elapsed=$((now - start_time))
      if [[ $elapsed -ge $next_emit ]]; then
        echo "   │  ├─ 💤 inflight (${elapsed}s)"
        # every 5s for first 15s, then every 15s thereafter
        if [[ $elapsed -lt 15 ]]; then
          next_emit=$((next_emit + 5))
        else
          next_emit=$((next_emit + 15))
        fi
      fi
    done
  ) &
  TIMER_PID=$!
}

stop_timer() {
  if [[ -n "$TIMER_PID" ]]; then
    kill "$TIMER_PID" 2>/dev/null || true
    wait "$TIMER_PID" 2>/dev/null || true
    TIMER_PID=""
  fi
}

# cleanup timer on exit
trap 'stop_timer; rm -f "$TEMP_STDOUT" "$TEMP_STDERR"' EXIT

# a caller's abort (ctrl-c, a harness kill) must reach the suite: the fuse runs it
# in its own process group, out of reach of the signal sent to this skill
MULTI_CHILD_PID=""  # the multi-mode child in flight; empty when none
STDOUT_LOG=""       # set once the log paths are known; read by the abort
STDERR_LOG=""

######################################################################
# .what = stop the run in flight on a caller's abort, and keep its logs
# .why  = a stopped run must free the seat and core at once, and must leave
#         its partial output where the caller can Read it
######################################################################
stop_run_on_abort() {
  # forward to a multi-mode child, whose own trap stops its suite
  if [[ -n "$MULTI_CHILD_PID" ]]; then
    kill -TERM "$MULTI_CHILD_PID" 2>/dev/null || true
    wait "$MULTI_CHILD_PID" 2>/dev/null || true
  fi
  # the status tree is open only while its timer runs; note that before it stops
  local in_status=false
  [[ -n "$TIMER_PID" ]] && in_status=true
  stop_bounded_run
  stop_timer

  # keep what a single-type run wrote so far, and say where
  # .note = a multi-mode parent runs no suite itself; each child keeps its own
  [[ -z "$STDOUT_LOG" || "${MULTI_MODE:-false}" == "true" ]] && return 0
  [[ -f "$TEMP_STDOUT" ]] && cp "$TEMP_STDOUT" "$STDOUT_LOG" 2>/dev/null
  [[ -f "$TEMP_STDERR" ]] && cp "$TEMP_STDERR" "$STDERR_LOG" 2>/dev/null
  # the run ends non-zero, so the notice goes to both streams: stdout continues
  # its tree, stderr gets the whole frame
  print_stop_on_abort "$in_status"
  {
    print_turtle_header "bummer dude..."
    print_tree_start "git.repo.test ${DISPLAY_ARGS:-}"
    [[ -n "${KEYRACK_STATUS:-}" ]] && print_tree_branch "keyrack" "$KEYRACK_STATUS"
    [[ -n "${SCOPE_PREVIEW_OUTPUT:-}" ]] && echo "$SCOPE_PREVIEW_OUTPUT"
    if [[ "$in_status" == "true" ]]; then
      print_bound_notice
      echo "   ├─ status"
    fi
    print_stop_on_abort "$in_status"
  } >&2
  return 0
}

######################################################################
# .what = say the run was stopped, and where its partial log is
# .why  = mid-run, the stop closes the open status tree in place; before the
#         status tree opens, it stands as its own tree
######################################################################
print_stop_on_abort() {
  local rel_stdout="${STDOUT_LOG#"${REPO_ROOT:-}"/}"
  local rel_stderr="${STDERR_LOG#"${REPO_ROOT:-}"/}"
  if [[ "$1" == "true" ]]; then
    echo "   │  └─ 🌙 stopped by the caller"
    echo "   └─ log"
    echo "      ├─ stdout: $rel_stdout"
    echo "      └─ stderr: $rel_stderr"
    return 0
  fi
  echo "   ├─ 🌙 stopped by the caller, before the run began"
  echo "   └─ log"
  echo "      ├─ stdout: $rel_stdout"
  echo "      └─ stderr: $rel_stderr"
}

trap 'stop_run_on_abort; exit 130' INT
trap 'stop_run_on_abort; exit 143' TERM
trap 'stop_run_on_abort; exit 129' HUP

######################################################################
# validate jest config exists for unit/integration/acceptance
# returns 0 if valid, exits 2 if config absent
######################################################################
validate_jest_config() {
  local test_type="$1"

  # skip for types, format, lint (no jest config needed)
  if [[ "$test_type" == "types" ]] || [[ "$test_type" == "format" ]] || [[ "$test_type" == "lint" ]]; then
    return 0
  fi

  # determine expected config files based on test type (.js preferred, .ts fallback)
  local config_file_js=""
  local config_file_ts=""
  case "$test_type" in
    unit)
      config_file_js="jest.unit.config.js"
      config_file_ts="jest.unit.config.ts"
      ;;
    integration)
      config_file_js="jest.integration.config.js"
      config_file_ts="jest.integration.config.ts"
      ;;
    acceptance)
      config_file_js="jest.acceptance.config.js"
      config_file_ts="jest.acceptance.config.ts"
      ;;
  esac

  # check if either config file exists
  if [[ -n "$config_file_js" ]] && [[ ! -f "$REPO_ROOT/$config_file_js" ]] && [[ ! -f "$REPO_ROOT/$config_file_ts" ]]; then
    local _output
    _output=$(
      print_turtle_header "bummer dude..."
      print_tree_start "git.repo.test --what $test_type"
      print_tree_branch "status" "constraint"
      echo "   └─ error: $config_file_ts not found"
      echo ""
      echo "hint: create $config_file_ts for ${test_type} tests"
      echo "      ehmpathy convention uses jest.{unit,integration,acceptance}.config.ts"
    )
    echo "$_output"      # stdout
    echo "$_output" >&2  # stderr
    exit 2
  fi
}

######################################################################
# get jest path pattern flag based on version
# jest ≤29: --testPathPattern (singular)
# jest ≥30: --testPathPatterns (plural)
######################################################################
get_jest_path_pattern_flag() {
  # read jest version from package.json (check both deps and devDeps)
  local jest_version
  jest_version=$(jq -r '.devDependencies.jest // .dependencies.jest // ""' "$REPO_ROOT/package.json" 2>/dev/null || echo "")

  # if jest not found, fail fast
  if [[ -z "$jest_version" ]]; then
    echo "--testPathPatterns"  # default to newer flag, let jest fail with clear error
    return
  fi

  # extract major version (strip prefix chars like ^, ~, >=, etc.)
  # e.g., ^29.7.0 → 29, ~30.0.0 → 30, >=29.0.0 → 29
  local jest_major
  jest_major=$(echo "$jest_version" | grep -oE '[0-9]+' | head -1)

  # if we couldn't parse a number, default to newer flag
  if [[ -z "$jest_major" ]] || ! [[ "$jest_major" =~ ^[0-9]+$ ]]; then
    echo "--testPathPatterns"
    return
  fi

  # jest ≤29 uses singular, jest ≥30 uses plural
  if [[ "$jest_major" -lt 30 ]]; then
    echo "--testPathPattern"
  else
    echo "--testPathPatterns"
  fi
}

######################################################################
# pick the ref to diff against for --changedSince
# prefer origin/main (the fetched trunk tip) so a drifted local main
# cannot widen scope: jest diffs against the merge-base (split point),
# and a stale local main lands that split before unrelated merged work,
# dragging its suites in. fall back to main when no remote-tracking ref
# exists (fresh clone, local-only repo, shallow ci checkout).
######################################################################
get_changed_since_ref() {
  if git rev-parse --verify --quiet origin/main > /dev/null 2>&1; then
    echo "origin/main"
    return
  fi
  echo "main"
}

######################################################################
# scope check: count matched files for scope
# returns count via stdout
######################################################################
get_scope_file_count() {
  local test_type="$1"
  local scope="$2"

  # skip for types, format, lint (no jest)
  if [[ "$test_type" == "types" ]] || [[ "$test_type" == "format" ]] || [[ "$test_type" == "lint" ]]; then
    echo "-1"  # -1 means N/A (these don't use jest)
    return
  fi

  # determine jest config file based on test type (.js preferred, .ts fallback)
  local jest_config=""
  case "$test_type" in
    unit)
      if [[ -f "$REPO_ROOT/jest.unit.config.js" ]]; then
        jest_config="-c ./jest.unit.config.js"
      elif [[ -f "$REPO_ROOT/jest.unit.config.ts" ]]; then
        jest_config="-c ./jest.unit.config.ts"
      fi
      ;;
    integration)
      if [[ -f "$REPO_ROOT/jest.integration.config.js" ]]; then
        jest_config="-c ./jest.integration.config.js"
      elif [[ -f "$REPO_ROOT/jest.integration.config.ts" ]]; then
        jest_config="-c ./jest.integration.config.ts"
      fi
      ;;
    acceptance)
      if [[ -f "$REPO_ROOT/jest.acceptance.config.js" ]]; then
        jest_config="-c ./jest.acceptance.config.js"
      elif [[ -f "$REPO_ROOT/jest.acceptance.config.ts" ]]; then
        jest_config="-c ./jest.acceptance.config.ts"
      fi
      ;;
  esac

  # use jest --listTests to get matched files
  # --no-install prevents npx from stall on "install jest?" prompt
  # respect THOROUGH flag: add --changedSince when not thorough.
  # compare to the trunk tip (origin/main when present, else main): jest diffs
  # against the merge-base (split point), so the trunk tip scopes to just this
  # branch's own changes. a stale local main lands the split before unrelated
  # merged work and drags its slow suites into scope.
  local changed_since=""
  if [[ "$THOROUGH" != "true" ]]; then
    changed_since="--changedSince=$(get_changed_since_ref)"
  fi

  # get the correct flag based on jest version (singular for ≤29, plural for ≥30)
  local path_flag
  path_flag=$(get_jest_path_pattern_flag)

  # only include path flag when scope is not "." (the default)
  # reason: --testPathPatterns "." overrides --changedSince behavior in jest
  local test_path_arg=""
  if [[ "$scope" != "." ]]; then
    test_path_arg="$path_flag $scope"
  fi

  local matched_files
  local jest_bin="$REPO_ROOT/node_modules/.bin/jest"

  # failfast if jest not installed
  if [[ ! -x "$jest_bin" ]]; then
    echo "-1"  # -1 means couldn't check
    return
  fi

  # shellcheck disable=SC2086
  if ! matched_files=$(nice -n 5 "$jest_bin" $jest_config --listTests $test_path_arg $changed_since 2>/dev/null); then
    echo "-1"  # -1 means couldn't check
    return
  fi

  # count non-empty lines (jest outputs one file per line)
  local file_count
  file_count=$(echo "$matched_files" | grep -cE '.+\.(tsx?|jsx?)$' 2>/dev/null || true)
  [[ -z "$file_count" ]] && file_count=0

  echo "$file_count"
}

######################################################################
# get matched files list for scope
# returns file paths via stdout (one per line)
######################################################################
get_scope_files() {
  local test_type="$1"
  local scope="$2"

  # skip for types, format, lint (no jest)
  if [[ "$test_type" == "types" ]] || [[ "$test_type" == "format" ]] || [[ "$test_type" == "lint" ]]; then
    return
  fi

  # determine jest config file based on test type (.js preferred, .ts fallback)
  local jest_config=""
  case "$test_type" in
    unit)
      if [[ -f "$REPO_ROOT/jest.unit.config.js" ]]; then
        jest_config="-c ./jest.unit.config.js"
      elif [[ -f "$REPO_ROOT/jest.unit.config.ts" ]]; then
        jest_config="-c ./jest.unit.config.ts"
      fi
      ;;
    integration)
      if [[ -f "$REPO_ROOT/jest.integration.config.js" ]]; then
        jest_config="-c ./jest.integration.config.js"
      elif [[ -f "$REPO_ROOT/jest.integration.config.ts" ]]; then
        jest_config="-c ./jest.integration.config.ts"
      fi
      ;;
    acceptance)
      if [[ -f "$REPO_ROOT/jest.acceptance.config.js" ]]; then
        jest_config="-c ./jest.acceptance.config.js"
      elif [[ -f "$REPO_ROOT/jest.acceptance.config.ts" ]]; then
        jest_config="-c ./jest.acceptance.config.ts"
      fi
      ;;
  esac

  # use jest --listTests to get matched files
  # respect THOROUGH flag: add --changedSince when not thorough.
  # compare to the trunk tip (origin/main when present, else main): jest diffs
  # against the merge-base (split point), so the trunk tip scopes to just this
  # branch's own changes. a stale local main lands the split before unrelated
  # merged work and drags its slow suites into scope.
  local changed_since=""
  if [[ "$THOROUGH" != "true" ]]; then
    changed_since="--changedSince=$(get_changed_since_ref)"
  fi

  # only include --testPathPatterns when scope is not "." (the default)
  # reason: --testPathPatterns "." overrides --changedSince behavior in jest
  local test_path_arg=""
  if [[ "$scope" != "." ]]; then
    test_path_arg="--testPathPatterns $scope"
  fi

  local matched_files
  local jest_bin="$REPO_ROOT/node_modules/.bin/jest"

  # skip if jest not installed
  if [[ ! -x "$jest_bin" ]]; then
    return
  fi

  # shellcheck disable=SC2086
  if ! matched_files=$(nice -n 5 "$jest_bin" $jest_config --listTests $test_path_arg $changed_since 2>/dev/null); then
    return
  fi

  # output lines that look like file paths (absolute or relative .ts/.js/.tsx/.jsx)
  # sort for deterministic output across runs
  echo "$matched_files" | grep -E '\.(tsx?|jsx?)$' 2>/dev/null | sort || true
}

######################################################################
# output plan mode result with file list
######################################################################
output_plan_mode() {
  local display_args="$1"
  local scope="$2"
  local scope_mode="$3"
  local file_count="$4"
  local files_output="$5"
  local resnap="${6:-false}"
  local max_display=21

  # a multi-mode child runs under its parent's header, as in apply mode
  [[ "$MULTI_CHILD" != "true" ]] && print_turtle_header "heres the wave..."
  print_tree_start "git.repo.test $display_args"

  # show scope info
  echo "   ├─ scope: $scope"
  echo "   │  └─ matched: $file_count files"

  # show file list
  echo "   └─ files"
  local total_files="$file_count"
  local rest=0
  local files_to_show="$max_display"

  if [[ "$total_files" -gt "$max_display" ]]; then
    rest=$((total_files - max_display))
  fi

  # collect files into array for proper last-item detection
  local -a file_array=()
  while IFS= read -r file_path; do
    [[ -z "$file_path" ]] && continue
    file_array+=("$file_path")
    [[ ${#file_array[@]} -ge $max_display ]] && break
  done <<< "$files_output"

  local display_count=${#file_array[@]}
  if [[ $display_count -eq 0 ]]; then
    echo "      └─ (none)"
  else
    for i in "${!file_array[@]}"; do
      local rel_path="${file_array[$i]#$REPO_ROOT/}"
      local is_last=$(( i == display_count - 1 ))

      if [[ $is_last -eq 1 ]]; then
        if [[ $rest -gt 0 ]]; then
          echo "      ├─ $rel_path"
          echo "      └─ ... ($rest more, $total_files total)"
        else
          echo "      └─ $rel_path"
        fi
      else
        echo "      ├─ $rel_path"
      fi
    done
  fi

  # warn if --resnap used with plan mode
  if [[ "$resnap" == "true" ]]; then
    echo ""
    echo "⚠️  note: --resnap has no effect in plan mode"
  fi

  # hint as coconut
  echo ""
  echo "🥥 did you know?"
  echo "   └─ run with \`--mode apply\` to execute"
}

######################################################################
# scope preview: show matched files before run
######################################################################
preview_scope_matches() {
  local scope="$1"
  local file_count="$2"
  local files_output="$3"
  local max_display=21

  echo "   ├─ scope: $scope"
  echo "   │  └─ matched: $file_count files"

  # show file list (peer to scope, not nested)
  echo "   ├─ files"
  local total_files="$file_count"
  local rest=0

  if [[ "$total_files" -gt "$max_display" ]]; then
    rest=$((total_files - max_display))
  fi

  # collect files into array for proper last-item detection
  local -a file_array=()
  while IFS= read -r file_path; do
    [[ -z "$file_path" ]] && continue
    file_array+=("$file_path")
    [[ ${#file_array[@]} -ge $max_display ]] && break
  done <<< "$files_output"

  local display_count=${#file_array[@]}
  if [[ $display_count -eq 0 ]]; then
    echo "   │  └─ (none)"
  else
    for i in "${!file_array[@]}"; do
      local rel_path="${file_array[$i]#$REPO_ROOT/}"
      local is_last=$(( i == display_count - 1 ))

      if [[ $is_last -eq 1 ]]; then
        if [[ $rest -gt 0 ]]; then
          echo "   │  ├─ $rel_path"
          echo "   │  └─ ... ($rest more, $total_files total)"
        else
          echo "   │  └─ $rel_path"
        fi
      else
        echo "   │  ├─ $rel_path"
      fi
    done
  fi
}

######################################################################
# parse arguments
######################################################################
WHAT=""
WHEN=""
SCOPES=()  # array to support multiple --scope flags
MODE="plan"  # plan | apply (plan = preview files, apply = run tests)
RESNAP=false
THOROUGH=false
LOG_MODE="auto"  # auto | always (auto = persist on failure; always = persist always)
MULTI_CHILD=false  # internal flag: set when invoked as child of multi-mode
BOUND_SECONDS=""  # bound in seconds; empty = the default (GIT_REPO_TEST_BOUND_DEFAULT)
BOUND_SOURCE="default"  # default | --timeout
BOUND_LEFT=""  # internal: the seconds a multi-mode call has left; empty outside one
ENV_NAME=""  # keyrack environment: test | prep | prod (default: test, required for acceptance)
ENV_GIVEN=""  # the --env the caller passed, before any default; a rerun command echoes only this
AGAINST=""  # test target: local | cloud (required for acceptance)
REST_ARGS=()

while [[ $# -gt 0 ]]; do
  case $1 in
    # rhachet passes these - ignore them
    --skill|--repo|--role)
      shift 2
      ;;
    --what)
      WHAT="$2"
      shift 2
      ;;
    --when)
      WHEN="$2"
      shift 2
      ;;
    --scope)
      # skip empty scope values
      [[ -n "$2" ]] && SCOPES+=("$2")
      shift 2
      ;;
    --mode)
      MODE="$2"
      shift 2
      ;;
    --resnap)
      RESNAP=true
      shift
      ;;
    --thorough)
      THOROUGH=true
      shift
      ;;
    --env)
      ENV_NAME="$2"
      ENV_GIVEN="$2"
      shift 2
      ;;
    --against)
      AGAINST="$2"
      shift 2
      ;;
    --locally)
      # deprecated: hardcut, provide clear error
      _output=$(
        print_turtle_header "hold up, dude..."
        print_tree_start "git.repo.test --locally"
        echo "   └─ error: --locally is deprecated"
        echo ""
        echo "use --against local|cloud instead:"
        echo "  --against local  = test against local server"
        echo "  --against cloud  = test against deployed service"
        echo ""
        echo "example:"
        echo "  git.repo.test.sh --what acceptance --against local --env test --mode apply"
      )
      echo "$_output"      # stdout
      echo "$_output" >&2  # stderr
      exit 2
      ;;
    --log)
      LOG_MODE="$2"
      shift 2
      ;;
    --_multi-child)
      MULTI_CHILD=true
      shift
      ;;
    --_bound-left)
      BOUND_LEFT="$2"
      shift 2
      ;;
    --timeout)
      # a value that is absent or another flag is no value: leave the flag to its own arm,
      # so the guard below names the real fault, not an "unknown argument" one flag later
      # a negative number (`-5`) is a bad value, not a flag: take it, so the guard names it
      BOUND_SOURCE="--timeout"
      BOUND_SECONDS=""
      shift
      if [[ $# -gt 0 ]] && { [[ "$1" != -* ]] || [[ "$1" =~ ^-[0-9] ]]; }; then
        BOUND_SECONDS="$1"
        shift
      fi
      ;;
    --timeout=*)
      BOUND_SOURCE="--timeout"
      BOUND_SECONDS="${1#--timeout=}"
      shift
      ;;
    --)
      shift
      REST_ARGS=("$@")
      break
      ;;
    --help|-h)
      echo "usage: git.repo.test.sh --what <type> [--mode plan|apply] [--scope <pattern>] [--resnap] [--thorough]"
      echo ""
      echo "run repo tests with turtle vibes summary and log capture"
      echo ""
      echo "options:"
      echo "  --what <type>       test type: types | format | lint | unit | integration | acceptance | all"
      echo "  --mode <mode>       plan | apply (default: plan)"
      echo "                        plan  = preview matched files"
      echo "                        apply = execute tests"
      echo "  --scope <pattern>   filter tests by pattern (regex supported, stackable)"
      echo "                        'foo'           match file path (default)"
      echo "                        'path://foo'    match file path (explicit)"
      echo "                        'name://foo'    match test/describe name"
      echo "                        (use multiple --scope flags to combine filters)"
      echo "  --resnap            update snapshots (sets RESNAP=true, requires --mode apply)"
      echo "  --thorough          run full suite (sets THOROUGH=true)"
      echo "  --env <name>        keyrack environment: test | prep | prod (required for acceptance)"
      echo "  --against <target>  test target: local | cloud (required for acceptance)"
      echo "                        local = test against local server (test:acceptance:locally)"
      echo "                        cloud = test against deployed service (test:acceptance)"
      echo "                        note: --env test --against cloud is invalid"
      echo "  --timeout <secs>    bound in whole seconds for the whole call (default and max: ${GIT_REPO_TEST_BOUND_MAX})"
      echo "                        a call past it is cut short and exits 2: the slow suite is yours to root cause"
      echo "                        may only narrow the bound, e.g. --timeout 120"
      echo "  --log <mode>        auto | always (default: auto)"
      echo "                        auto = persist logs on failure only"
      echo "                        always = persist logs on success and failure"
      echo "  --help, -h          show this help"
      exit 0
      ;;
    *)
      echo "error: unknown argument: $1"
      exit 2
      ;;
  esac
done

######################################################################
# .what = this call, as a command to rerun under another bound
# .why  = a coconut's last line is the command the human copies; it must carry
#         every flag the type needs (acceptance needs --against and --env), or
#         the copy stops at parse instead of a rerun
# usage: get_rerun_command <seconds>
######################################################################
get_rerun_command() {
  echo "rhx git.repo.test${WHAT:+ --what $WHAT}${AGAINST:+ --against $AGAINST}${ENV_GIVEN:+ --env $ENV_GIVEN}${MODE:+ --mode $MODE}${1:+ --timeout $1}"
}

######################################################################
# .what = the bound a bad --timeout most likely meant, or empty for none
# .why  = a rerun hint must not guess wide: `5m` meant 300, `007` meant 7;
#         any other bad value names no bound, so the rerun omits --timeout
# usage: get_bound_meant <value>
######################################################################
get_bound_meant() {
  [[ "$1" =~ ^([1-9][0-9]*)m$ ]] && echo "$((BASH_REMATCH[1] * 60))" && return 0
  [[ "$1" =~ ^0+([1-9][0-9]*)$ ]] && echo "${BASH_REMATCH[1]}" && return 0
  return 0
}

######################################################################
# validate --timeout, then apply the default bound
# a bad value stops here, before plan or apply, so a typo never reads as a red suite
######################################################################
if [[ "$BOUND_SOURCE" == "--timeout" ]] && ! is_bound_valid "$BOUND_SECONDS"; then
  {
    print_turtle_header "bummer dude..."
    print_tree_start "git.repo.test${WHAT:+ --what $WHAT} --mode $MODE --timeout ${BOUND_SECONDS:-(empty)}"
    echo "   └─ ✋ ConstraintError: --timeout must be whole seconds, e.g. --timeout 120"
    echo ""
    echo "🥥 did you know?"
    # a value in minutes (`5m`) or with lead zeros (`007`) names the bound it meant; rerun with that
    bound_fix=$(get_bound_meant "$BOUND_SECONDS")
    [[ -n "$bound_fix" ]] && is_bound_above_max "$bound_fix" && bound_fix="$GIT_REPO_TEST_BOUND_MAX"
    [[ -n "$bound_fix" ]] && echo "   ├─ in whole seconds, $BOUND_SECONDS reads as --timeout $bound_fix"
    echo "   ├─ --timeout narrows the bound, up to the ${GIT_REPO_TEST_BOUND_MAX}s max; omit it for the ${GIT_REPO_TEST_BOUND_DEFAULT}s default"
    echo "   └─ rerun: $(get_rerun_command "$bound_fix")"
  } | emit_to_both
  exit 2
fi

# a bound above the max is refused: no call may run past it
if [[ "$BOUND_SOURCE" == "--timeout" ]] && is_bound_above_max "$BOUND_SECONDS"; then
  {
    print_turtle_header "bummer dude..."
    print_tree_start "git.repo.test${WHAT:+ --what $WHAT} --mode $MODE --timeout $BOUND_SECONDS"
    echo "   └─ ✋ ConstraintError: --timeout $BOUND_SECONDS is past the ${GIT_REPO_TEST_BOUND_MAX}s max for any call"
    echo "      └─ a suite that needs more is too slow: fix its speed, never its bound"
    echo ""
    echo "🥥 did you know?"
    echo "   ├─ the max holds for the whole call, every type and every scope"
    echo "   └─ rerun under the max: $(get_rerun_command "$GIT_REPO_TEST_BOUND_MAX")"
  } | emit_to_both
  exit 2
fi
[[ -z "$BOUND_SECONDS" ]] && BOUND_SECONDS="$GIT_REPO_TEST_BOUND_DEFAULT"

# the fuse for this run: the whole bound, or what a multi-mode call has left of it
BOUND_FUSE_SECONDS="${BOUND_LEFT:-$BOUND_SECONDS}"

######################################################################
# parse scope patterns: uri format (path://foo, name://foo)
# supports multiple --scope flags that stack together
######################################################################
PATH_PATTERNS=()   # patterns to filter by file path
NAME_PATTERNS=()   # patterns to filter by test name
SCOPE=""           # legacy: first scope for display and backwards compat
SCOPE_MODE="both"  # legacy: both | path | name (for first scope only)
SCOPE_PATTERN=""   # legacy: pattern for first scope

for scope_item in "${SCOPES[@]}"; do
  # set legacy SCOPE to first item for backwards compatibility
  [[ -z "$SCOPE" ]] && SCOPE="$scope_item"

  # uri format: path://foo or name://foo
  if [[ "$scope_item" =~ ^path://(.+)$ ]]; then
    PATH_PATTERNS+=("${BASH_REMATCH[1]}")
    # set legacy mode/pattern for first scope
    if [[ "${#SCOPES[@]}" -eq 1 ]] || [[ "$scope_item" == "${SCOPES[0]}" ]]; then
      SCOPE_MODE="path"
      SCOPE_PATTERN="${BASH_REMATCH[1]}"
    fi
  elif [[ "$scope_item" =~ ^name://(.+)$ ]]; then
    NAME_PATTERNS+=("${BASH_REMATCH[1]}")
    # set legacy mode/pattern for first scope
    if [[ "${#SCOPES[@]}" -eq 1 ]] || [[ "$scope_item" == "${SCOPES[0]}" ]]; then
      SCOPE_MODE="name"
      SCOPE_PATTERN="${BASH_REMATCH[1]}"
    fi
  else
    # bare scope defaults to path
    PATH_PATTERNS+=("$scope_item")
    # set legacy mode/pattern for first scope
    if [[ "${#SCOPES[@]}" -eq 1 ]] || [[ "$scope_item" == "${SCOPES[0]}" ]]; then
      SCOPE_MODE="both"
      SCOPE_PATTERN="$scope_item"
    fi
  fi
done

######################################################################
# block raw filter flags in REST_ARGS
######################################################################
for arg in "${REST_ARGS[@]}"; do
  if [[ "$arg" == "--testNamePattern" ]] || [[ "$arg" == "-t" ]]; then
    _output=$(
      print_turtle_header "hold up, dude..."
      print_tree_start "git.repo.test"
      echo "   └─ ✋ blocked: raw --testNamePattern detected"
      echo ""
      echo "🥥 did you know?"
      echo "   ├─ --scope 'foo' filters by file path"
      echo "   ├─ --scope 'path://foo' filters by file path (explicit)"
      echo "   └─ --scope 'name://foo' filters by test name"
    )
    echo "$_output"      # stdout
    echo "$_output" >&2  # stderr
    exit 2
  fi
  if [[ "$arg" == "--testPathPattern" ]] || [[ "$arg" == "--testPathPatterns" ]]; then
    _output=$(
      print_turtle_header "hold up, dude..."
      print_tree_start "git.repo.test"
      echo "   └─ ✋ blocked: raw $arg detected"
      echo ""
      echo "🥥 did you know?"
      echo "   ├─ --scope 'foo' filters by file path"
      echo "   ├─ --scope 'path://foo' filters by file path (explicit)"
      echo "   └─ --scope 'name://foo' filters by test name"
    )
    echo "$_output"      # stdout
    echo "$_output" >&2  # stderr
    exit 2
  fi
done

######################################################################
# validate arguments
######################################################################
if [[ -z "$WHAT" ]]; then
  _output=$(
    print_turtle_header "bummer dude..."
    print_tree_start "git.repo.test"
    echo "   └─ error: --what is required"
    echo ""
    echo "usage: git.repo.test.sh --what <lint|unit|integration|acceptance|all>"
  )
  echo "$_output"      # stdout
  echo "$_output" >&2  # stderr
  exit 2
fi

# validate --what value(s)
# supports: single value, comma-separated list, or "all"
VALID_TYPES=("types" "format" "lint" "unit" "integration" "acceptance")

# "all" means the traditional test types (not types/format which are optional)
ALL_TYPES=("lint" "unit" "integration" "acceptance")

validate_what_value() {
  local value="$1"
  for valid in "${VALID_TYPES[@]}"; do
    if [[ "$value" == "$valid" ]]; then
      return 0
    fi
  done
  return 1
}

# check if comma-separated
if [[ "$WHAT" == *","* ]]; then
  # split and validate each
  IFS=',' read -ra WHAT_TYPES <<< "$WHAT"
  for wtype in "${WHAT_TYPES[@]}"; do
    if ! validate_what_value "$wtype"; then
      _output=$(
        print_turtle_header "bummer dude..."
        print_tree_start "git.repo.test --what $WHAT"
        echo "   └─ error: invalid type '$wtype' in --what list"
        echo ""
        echo "valid values: types | format | lint | unit | integration | acceptance | all"
        echo "example: --what types,lint,unit"
      )
      echo "$_output"      # stdout
      echo "$_output" >&2  # stderr
      exit 2
    fi
  done
  # mark as multi-mode
  MULTI_MODE=true
elif [[ "$WHAT" == "all" ]]; then
  WHAT_TYPES=("${ALL_TYPES[@]}")
  MULTI_MODE=true
else
  # single value validation
  if ! validate_what_value "$WHAT"; then
    _output=$(
      print_turtle_header "bummer dude..."
      print_tree_start "git.repo.test --what $WHAT"
      echo "   └─ error: invalid --what value '$WHAT'"
      echo ""
      echo "valid values: types | format | lint | unit | integration | acceptance | all"
      echo "example: --what types,lint,unit"
    )
    echo "$_output"      # stdout
    echo "$_output" >&2  # stderr
    exit 2
  fi
  MULTI_MODE=false
fi

# compute namespaced log directory
LOG_DIR="${LOG_BASE}/what=${WHAT}"

######################################################################
# validate mode
######################################################################
if [[ "$MODE" != "plan" ]] && [[ "$MODE" != "apply" ]]; then
  _output=$(
    print_turtle_header "bummer dude..."
    print_tree_start "git.repo.test --what $WHAT"
    echo "   └─ error: invalid --mode value '$MODE'"
    echo ""
    echo "valid values: plan | apply"
    echo "  plan  = preview matched files (default)"
    echo "  apply = execute tests"
  )
  echo "$_output"      # stdout
  echo "$_output" >&2  # stderr
  exit 2
fi

# note: --resnap note for plan mode is shown inline in output_plan_mode

######################################################################
# validate --against (only valid with acceptance/all, required for acceptance/all)
######################################################################
if [[ -n "$AGAINST" ]] && [[ "$WHAT" != "acceptance" ]] && [[ "$WHAT" != "all" ]]; then
  _output=$(
    print_turtle_header "bummer dude..."
    print_tree_start "git.repo.test --what $WHAT --against $AGAINST"
    echo "   └─ error: --against only valid with --what acceptance or --what all"
    echo ""
    echo "unit and integration tests do not need --against"
  )
  echo "$_output"      # stdout
  echo "$_output" >&2  # stderr
  exit 2
fi

if [[ "$WHAT" == "all" ]] && [[ -z "$AGAINST" ]]; then
  _output=$(
    print_turtle_header "bummer dude..."
    print_tree_start "git.repo.test --what all"
    echo "   └─ error: --against local|cloud required for --what all"
    echo ""
    echo "--what all includes acceptance tests, which require --against"
    echo "  --against local  = test against local server"
    echo "  --against cloud  = test against deployed service"
  )
  echo "$_output"      # stdout
  echo "$_output" >&2  # stderr
  exit 2
fi

if [[ "$WHAT" == "acceptance" ]] && [[ -z "$AGAINST" ]]; then
  _output=$(
    print_turtle_header "bummer dude..."
    print_tree_start "git.repo.test --what acceptance"
    echo "   └─ error: --against local|cloud required for acceptance"
    echo ""
    echo "specify where to run acceptance tests:"
    echo "  --against local  = test against local server"
    echo "  --against cloud  = test against deployed service"
  )
  echo "$_output"      # stdout
  echo "$_output" >&2  # stderr
  exit 2
fi

if [[ -n "$AGAINST" ]] && [[ "$AGAINST" != "local" ]] && [[ "$AGAINST" != "cloud" ]]; then
  _output=$(
    print_turtle_header "bummer dude..."
    print_tree_start "git.repo.test --against $AGAINST"
    echo "   └─ error: --against must be 'local' or 'cloud'"
    echo ""
    echo "valid values:"
    echo "  --against local  = test against local server"
    echo "  --against cloud  = test against deployed service"
  )
  echo "$_output"      # stdout
  echo "$_output" >&2  # stderr
  exit 2
fi

######################################################################
# validate --env (required for acceptance/all)
######################################################################
if [[ "$WHAT" == "acceptance" ]] && [[ -z "$ENV_NAME" ]]; then
  _output=$(
    print_turtle_header "bummer dude..."
    print_tree_start "git.repo.test --what acceptance --against $AGAINST"
    echo "   └─ error: --env test|prep|prod required for acceptance"
    echo ""
    echo "specify which credentials to use:"
    echo "  --env test  = test credentials (local only)"
    echo "  --env prep  = prep credentials"
    echo "  --env prod  = prod credentials"
  )
  echo "$_output"      # stdout
  echo "$_output" >&2  # stderr
  exit 2
fi

if [[ "$WHAT" == "all" ]] && [[ -z "$ENV_NAME" ]]; then
  _output=$(
    print_turtle_header "bummer dude..."
    print_tree_start "git.repo.test --what all --against $AGAINST"
    echo "   └─ error: --env test|prep|prod required for --what all"
    echo ""
    echo "--what all includes acceptance tests, which require --env"
    echo "  --env test  = test credentials (local only)"
    echo "  --env prep  = prep credentials"
    echo "  --env prod  = prod credentials"
  )
  echo "$_output"      # stdout
  echo "$_output" >&2  # stderr
  exit 2
fi

######################################################################
# validate --env test --against cloud is invalid
######################################################################
if [[ "$ENV_NAME" == "test" ]] && [[ "$AGAINST" == "cloud" ]]; then
  _output=$(
    print_turtle_header "bummer dude..."
    print_tree_start "git.repo.test --env test --against cloud"
    echo "   └─ error: --env test is not deployed to cloud"
    echo ""
    echo "test environment only works with local:"
    echo "  --against local --env test  = valid"
    echo "  --against cloud --env prep  = valid"
    echo "  --against cloud --env prod  = valid"
  )
  echo "$_output"      # stdout
  echo "$_output" >&2  # stderr
  exit 2
fi

# default --env to test for non-acceptance tests (integration still needs keyrack)
if [[ -z "$ENV_NAME" ]] && [[ "$WHAT" != "acceptance" ]]; then
  ENV_NAME="test"
fi

######################################################################
# validate git repo context
######################################################################
if ! git rev-parse --git-dir > /dev/null 2>&1; then
  _output=$(
    print_turtle_header "bummer dude..."
    print_tree_start "git.repo.test --what $WHAT"
    echo "   └─ error: not in a git repository"
  )
  echo "$_output"      # stdout
  echo "$_output" >&2  # stderr
  exit 2
fi

REPO_ROOT=$(git rev-parse --show-toplevel)

######################################################################
# validate package.json
######################################################################
if [[ ! -f "$REPO_ROOT/package.json" ]]; then
  _output=$(
    print_turtle_header "bummer dude..."
    print_tree_start "git.repo.test --what $WHAT"
    echo "   └─ error: no package.json found"
    echo ""
    echo "this skill requires a node.js project with package.json"
  )
  echo "$_output"      # stdout
  echo "$_output" >&2  # stderr
  exit 2
fi

######################################################################
# validate npm command exists (skip for --what all, checked per-type)
######################################################################
validate_npm_command() {
  local test_type="$1"
  local cmd="test:${test_type}"
  # use test:acceptance:locally when --against local
  if [[ "$test_type" == "acceptance" ]] && [[ "$AGAINST" == "local" ]]; then
    cmd="test:acceptance:locally"
  fi
  if ! grep -q "\"$cmd\"" "$REPO_ROOT/package.json"; then
    # hook.onStop context: silently exit — repo may lack this command
    if [[ "$WHEN" == "hook.onStop" ]]; then
      exit 0
    fi

    # build display string
    local display_str="git.repo.test --what $test_type"
    [[ -n "$AGAINST" ]] && display_str="$display_str --against $AGAINST"

    local _output
    _output=$(
      print_turtle_header "bummer dude..."
      print_tree_start "$display_str"
      print_tree_branch "status" "constraint"
      echo "   └─ error: no '$cmd' command in package.json"
      echo ""
      echo "hint: ehmpathy convention uses 'test:lint', 'test:unit', 'test:integration', 'test:acceptance'"
    )
    echo "$_output"      # stdout
    echo "$_output" >&2  # stderr
    exit 2
  fi
}

# validate npm command exists (skip for multi-mode - validated per-type in loop)
if [[ "$MULTI_MODE" != "true" ]]; then
  validate_npm_command "$WHAT"
fi

# validate jest config exists (skip for multi-mode - validated per-type in loop)
if [[ "$MULTI_MODE" != "true" ]]; then
  validate_jest_config "$WHAT"
fi

######################################################################
# keyrack unlock (integration/acceptance only)
######################################################################
KEYRACK_STATUS=""

unlock_keyrack() {
  # skip for types, format, lint, and unit — only integration/acceptance need credentials
  local test_type="$1"
  if [[ "$test_type" == "types" ]] || [[ "$test_type" == "format" ]] || [[ "$test_type" == "lint" ]] || [[ "$test_type" == "unit" ]]; then
    return 0
  fi

  # unlock keyrack for integration/acceptance
  local unlock_output
  if unlock_output=$(rhx keyrack unlock --owner ehmpath --env "$ENV_NAME" 2>&1); then
    KEYRACK_STATUS="unlocked ehmpath/$ENV_NAME"
    # export credentials as env vars so subprocesses can access them
    eval "$(rhx keyrack source --owner ehmpath --env "$ENV_NAME" --lenient 2>/dev/null)" || true
    return 0
  else
    local _output
    _output=$(
      print_turtle_header "bummer dude..."
      print_tree_start "git.repo.test --what $test_type"
      print_tree_branch "status" "malfunction"
      echo "   └─ error: keyrack unlock failed"
      echo ""
      echo "hint: check keyrack setup with 'rhx keyrack status --owner ehmpath'"
      echo ""
      echo "$unlock_output"
    )
    echo "$_output"      # stdout
    echo "$_output" >&2  # stderr
    exit 1
  fi
}

# unlock keyrack (skip for multi-mode - handled per-type in loop)
if [[ "$MULTI_MODE" != "true" ]]; then
  unlock_keyrack "$WHAT"
fi

######################################################################
# findsert log directory and .gitignore
######################################################################
LOG_PATH="$REPO_ROOT/$LOG_DIR"
mkdir -p "$LOG_PATH"

GITIGNORE_PATH="$LOG_PATH/.gitignore"
if [[ ! -f "$GITIGNORE_PATH" ]]; then
  echo "# auto-generated by git.repo.test skill" > "$GITIGNORE_PATH"
  echo "*" >> "$GITIGNORE_PATH"
fi

######################################################################
# generate isotime filename (filesystem-safe: colons to hyphens)
######################################################################
ISOTIME=$(date -u +"%Y-%m-%dT%H-%M-%SZ")
STDOUT_LOG="$LOG_PATH/${ISOTIME}.stdout.log"
STDERR_LOG="$LOG_PATH/${ISOTIME}.stderr.log"

# temp files for capture (only persist to log on error)
TEMP_STDOUT=$(mktemp)
TEMP_STDERR=$(mktemp)
# note: trap for cleanup is set in timer section above

######################################################################
# build and run test command
######################################################################
cd "$REPO_ROOT"

# build args for display
DISPLAY_ARGS="--what $WHAT"
for scope_item in "${SCOPES[@]}"; do
  DISPLAY_ARGS="$DISPLAY_ARGS --scope $scope_item"
done
[[ "$MODE" == "apply" ]] && DISPLAY_ARGS="$DISPLAY_ARGS --mode apply"
[[ "$RESNAP" == "true" ]] && DISPLAY_ARGS="$DISPLAY_ARGS --resnap"
[[ "$THOROUGH" == "true" ]] && DISPLAY_ARGS="$DISPLAY_ARGS --thorough"
[[ -n "$AGAINST" ]] && DISPLAY_ARGS="$DISPLAY_ARGS --against $AGAINST"
[[ -n "$ENV_NAME" ]] && [[ "$WHAT" == "acceptance" || "$ENV_NAME" != "test" ]] && DISPLAY_ARGS="$DISPLAY_ARGS --env $ENV_NAME"
[[ "$BOUND_SOURCE" == "--timeout" ]] && DISPLAY_ARGS="$DISPLAY_ARGS --timeout $BOUND_SECONDS"

######################################################################
# parse lint output (for defect count)
######################################################################
parse_lint_output() {
  local stdout_file="$1"
  local error_count=0

  if [[ -f "$stdout_file" ]]; then
    # biome outputs "Found X errors" or "X error(s)"
    if grep -qiE "found [0-9]+ errors?" "$stdout_file"; then
      error_count=$(grep -oiE "found [0-9]+ errors?" "$stdout_file" | grep -oE "[0-9]+" | head -1 || echo "0")
    # eslint outputs "X problems (Y errors, Z warnings)" or "X errors"
    elif grep -qE "[0-9]+ errors?" "$stdout_file"; then
      error_count=$(grep -oE "[0-9]+ errors?" "$stdout_file" | head -1 | grep -oE "[0-9]+" || echo "0")
    fi
  fi

  echo "$error_count"
}

######################################################################
# parse jest output (for stats)
######################################################################
parse_jest_output() {
  local stdout_file="$1"

  # defaults
  JEST_SUITES=""
  JEST_PASSED=""
  JEST_FAILED=""
  JEST_SKIPPED=""
  JEST_TOTAL=""
  JEST_TIME=""
  JEST_NO_TESTS=false

  if [[ ! -f "$stdout_file" ]]; then
    return
  fi

  # detect no tests matched
  # .note = anchored to line start: jest prints its own notice there, while a failed
  #         test's code frame or received value prints the same words indented
  if grep -qE "^(No tests found|testPathPattern.*matched 0 files)" "$stdout_file"; then
    JEST_NO_TESTS=true
    return
  fi

  # parse Test Suites line: "Test Suites: 3 passed, 3 total" or "Test Suites: 1 failed, 2 passed, 3 total"
  local suites_line
  suites_line=$(grep -E "Test Suites:" "$stdout_file" | tail -1 || true)
  if [[ -n "$suites_line" ]]; then
    # extract total from end
    JEST_SUITES=$(echo "$suites_line" | grep -oE "[0-9]+ total" | grep -oE "[0-9]+" || echo "")
  fi

  # parse Tests line: "Tests: 12 passed, 2 skipped, 14 total" or "Tests: 1 failed, 11 passed, 2 skipped, 14 total"
  # note: jest 30 may output "Tests: 0 total" with no passed/failed/skipped when testNamePattern matches 0
  local tests_line
  tests_line=$(grep -E "^Tests:" "$stdout_file" | tail -1 || true)
  if [[ -n "$tests_line" ]]; then
    JEST_PASSED=$(echo "$tests_line" | grep -oE "[0-9]+ passed" | grep -oE "[0-9]+" || echo "0")
    JEST_FAILED=$(echo "$tests_line" | grep -oE "[0-9]+ failed" | grep -oE "[0-9]+" || echo "0")
    JEST_SKIPPED=$(echo "$tests_line" | grep -oE "[0-9]+ skipped" | grep -oE "[0-9]+" || echo "0")
    # parse total if present, otherwise compute from components
    local total_field
    total_field=$(echo "$tests_line" | grep -oE "[0-9]+ total" | grep -oE "[0-9]+" || echo "")
    if [[ -n "$total_field" ]]; then
      JEST_TOTAL="$total_field"
    else
      # jest 30 may not include "total" field - compute from passed+failed+skipped
      JEST_TOTAL=$((${JEST_PASSED:-0} + ${JEST_FAILED:-0} + ${JEST_SKIPPED:-0}))
    fi
  fi

  # parse Time line: "Time: 12.345 s" or "Time: 1.234s"
  local time_line
  time_line=$(grep -E "^Time:" "$stdout_file" | tail -1 || true)
  if [[ -n "$time_line" ]]; then
    JEST_TIME=$(echo "$time_line" | grep -oE "[0-9]+\.?[0-9]*" | head -1 || echo "")
    [[ -n "$JEST_TIME" ]] && JEST_TIME="${JEST_TIME}s"
  fi
}

######################################################################
# run single test type
######################################################################
run_single_test() {
  local test_type="$1"
  local temp_stdout="$2"
  local temp_stderr="$3"

  # npm command name for this test type
  local npm_target="test:${test_type}"
  # use test:acceptance:locally when --against local
  if [[ "$test_type" == "acceptance" ]] && [[ "$AGAINST" == "local" ]]; then
    npm_target="test:acceptance:locally"
  fi

  # build jest args
  local jest_args=()

  # add scope filters (skip for lint)
  # supports stacked scopes: multiple path patterns AND name patterns
  if [[ "$test_type" != "lint" ]]; then
    # add path patterns
    if [[ ${#PATH_PATTERNS[@]} -gt 0 ]]; then
      local path_flag
      path_flag=$(get_jest_path_pattern_flag)
      for pattern in "${PATH_PATTERNS[@]}"; do
        jest_args+=("$path_flag" "$pattern")
      done
    fi

    # add name patterns
    if [[ ${#NAME_PATTERNS[@]} -gt 0 ]]; then
      for pattern in "${NAME_PATTERNS[@]}"; do
        jest_args+=("--testNamePattern" "$pattern")
      done
    fi
  fi

  # add REST_ARGS (skip for lint)
  if [[ ${#REST_ARGS[@]} -gt 0 ]] && [[ "$test_type" != "lint" ]]; then
    jest_args+=("${REST_ARGS[@]}")
  fi

  # set env vars for execution
  local -a env_vars=()
  if [[ "$RESNAP" == "true" ]] && [[ "$test_type" != "lint" ]]; then
    env_vars+=("RESNAP=true")
  fi
  if [[ "$THOROUGH" == "true" ]]; then
    env_vars+=("THOROUGH=true")
  fi

  # the npm argv: the target, then `-- <jest args>` only when there are any
  local -a npm_args=("run" "$npm_target")
  [[ ${#jest_args[@]} -gt 0 ]] && npm_args+=("--" "${jest_args[@]}")

  # run command under the bound, at lower priority to avoid lockup
  # use env + array execution to avoid bash -c string issues
  # .note = run_bounded sets BOUND_OUTCOME; the caller reads it after this returns,
  #         so this call stays in the current shell
  # .note = the suite's streams go to the temp logs via --stdout/--stderr, never a
  #         redirect on this call: that would move the skill's own fd 1 for the whole
  #         call, so an abort trap that fires mid-run would write into the suite's log
  local exit_code=0
  run_bounded --stdout "$temp_stdout" --stderr "$temp_stderr" "$BOUND_FUSE_SECONDS" nice -n 5 env "${env_vars[@]}" npm "${npm_args[@]}" || exit_code=$?

  return $exit_code
}

######################################################################
# output success for single test
# note: header/tree start already printed progressively
######################################################################
output_success() {
  local test_type="$1"
  local rel_stdout="$2"
  local rel_stderr="$3"
  local progressive="${4:-false}"
  local total_time="${5:-}"

  # only print header if not progressive (e.g., --what all)
  if [[ "$progressive" != "true" ]]; then
    print_turtle_header "cowabunga!"
    print_tree_start "git.repo.test $DISPLAY_ARGS"

    # keyrack line if applicable
    if [[ -n "$KEYRACK_STATUS" ]]; then
      print_tree_branch "keyrack" "$KEYRACK_STATUS"
    fi
    print_tree_branch "status" "passed"
  else
    # progressive mode: emit nested passed line under status parent
    if [[ -n "$total_time" ]]; then
      echo "   │  └─ 🎉 passed (${total_time}s)"
    else
      echo "   │  └─ 🎉 passed"
    fi
  fi

  # stats for non-lint tests
  if [[ "$test_type" != "lint" ]] && [[ -n "$JEST_SUITES" ]]; then
    echo "   ├─ stats"
    echo "   │  ├─ suites: ${JEST_SUITES} files"
    echo "   │  ├─ tests: ${JEST_PASSED:-0} passed, ${JEST_FAILED:-0} failed, ${JEST_SKIPPED:-0} skipped"
    echo "   │  └─ time: ${total_time:-?}s"
  fi

  # log section based on LOG_MODE
  if [[ "$LOG_MODE" == "always" ]]; then
    # always mode: logs persisted, show paths
    echo "   └─ log"
    echo "      ├─ stdout: $rel_stdout"
    echo "      └─ stderr: $rel_stderr"
  else
    # auto mode: logs not persisted on success
    echo "   └─ log"
    echo "      ├─ omitted on success by default"
    echo "      └─ hint: use \`--log always\` to persist when desired"
  fi
}

######################################################################
# output failure for single test
# note: header/tree start already printed progressively
######################################################################
output_failure() {
  local test_type="$1"
  local rel_stdout="$2"
  local rel_stderr="$3"
  local is_malfunction="$4"
  local progressive="${5:-false}"
  local total_time="${6:-}"

  # only print header if not progressive (e.g., --what all)
  if [[ "$progressive" != "true" ]]; then
    print_turtle_header "bummer dude..."
    print_tree_start "git.repo.test $DISPLAY_ARGS"

    # keyrack line if applicable
    if [[ -n "$KEYRACK_STATUS" ]]; then
      print_tree_branch "keyrack" "$KEYRACK_STATUS"
    fi
  fi

  if [[ "$is_malfunction" == "true" ]]; then
    if [[ "$progressive" == "true" ]]; then
      if [[ -n "$total_time" ]]; then
        echo "   │  └─ 💥 malfunction (${total_time}s)"
      else
        echo "   │  └─ 💥 malfunction"
      fi
    else
      print_tree_branch "status" "malfunction"
    fi
    echo "   └─ log: $rel_stderr"
    echo ""
    # a broken fuse names its own cause in the `💥 MalfunctionError` tree that follows;
    # any other malfunction is npm's, told in the raw stderr that follows
    [[ "$BOUND_OUTCOME" == "broken" ]] && return 0
    echo "npm command failed. check the log for details."
  else
    if [[ "$progressive" == "true" ]]; then
      if [[ -n "$total_time" ]]; then
        echo "   │  └─ ✋ failed (${total_time}s)"
      else
        echo "   │  └─ ✋ failed"
      fi
    else
      print_tree_branch "status" "failed"
    fi

    # stats for non-lint tests
    if [[ "$test_type" != "lint" ]] && [[ -n "$JEST_SUITES" ]]; then
      echo "   ├─ stats"
      echo "   │  ├─ suites: ${JEST_SUITES} files"
      echo "   │  ├─ tests: ${JEST_PASSED:-0} passed, ${JEST_FAILED:-0} failed, ${JEST_SKIPPED:-0} skipped"
      echo "   │  └─ time: ${total_time:-?}s"
    elif [[ "$test_type" == "lint" ]]; then
      local error_count
      error_count=$(parse_lint_output "$TEMP_STDOUT")
      if [[ "$error_count" -gt 0 ]]; then
        print_tree_branch "defects" "$error_count"
      fi
    fi

    # log section
    echo "   ├─ log"
    echo "   │  ├─ stdout: $rel_stdout"
    echo "   │  └─ stderr: $rel_stderr"

    # tip
    if [[ "$test_type" == "lint" ]]; then
      echo "   └─ tip: try \`npm run fix\` then rerun, or Read the log path above for details"
    else
      echo "   └─ tip: Read the log for full test output and failure details"
    fi
  fi
}

######################################################################
# output no tests matched
# usage: output_no_tests <progressive> <has_scope> <in_status>
#   progressive = true  → continue the tree already on stdout
#   progressive = false → the whole frame, header first (for stderr)
#   in_status   = true  → the run's status tree is open: close it in place,
#                         never a second `status` beside it
######################################################################
output_no_tests() {
  local progressive="${1:-false}"
  local has_scope="${2:-false}"
  local in_status="${3:-false}"

  # the whole frame redraws what stdout already showed
  if [[ "$progressive" != "true" ]]; then
    if [[ "$has_scope" == "true" ]]; then
      print_turtle_header "bummer dude..."
    else
      print_turtle_header "all clear..."
    fi
    print_tree_start "git.repo.test $DISPLAY_ARGS"
    [[ -n "$KEYRACK_STATUS" ]] && print_tree_branch "keyrack" "$KEYRACK_STATUS"
    [[ -n "$SCOPE_PREVIEW_OUTPUT" ]] && echo "$SCOPE_PREVIEW_OUTPUT"
    if [[ "$in_status" == "true" ]]; then
      print_bound_notice
      echo "   ├─ status"
    fi
  fi

  if [[ "$has_scope" == "true" ]]; then
    local scope_display status_line
    scope_display=$(format_scope_display "${SCOPES[@]}")
    status_line=$(print_tree_branch "status" "constraint")
    [[ "$in_status" == "true" ]] && status_line="   │  └─ ✋ constraint"
    echo "$status_line"
    echo "   └─ error: no tests matched scope '$scope_display'"
    echo ""
    echo "hint: check the scope pattern or run without --scope to see all tests"
    return 0
  fi

  local status_line
  status_line=$(print_tree_branch "status" "skipped")
  [[ "$in_status" == "true" ]] && status_line="   │  └─ 🌙 skipped"
  echo "$status_line"
  echo "   ├─ files: 0 (no test files changed since origin/main)"
  echo "   └─ tests: 0 (no tests to run)"
  echo ""
  echo "🥥 did you know?"
  echo "   ├─ jest --changedSince may miss some file changes"
  echo "   └─ use --scope and --thorough to target tests directly"
}

######################################################################
# .what = output a run cut short at its bound
# .why  = the slow suite is the caller's defect: name the bound, the owner,
#         and the next moves, so a cut teaches instead of a silent hold
# usage: output_cut_at_bound <rel_stdout> <rel_stderr> <progressive>
#   progressive = true  → continue the tree already on stdout
#   progressive = false → the whole frame, header first (for stderr)
######################################################################
######################################################################
# .what = the bound branch, and the caller's-clock line beneath it
# .why  = one render for the bound wherever it shows, so the label and the
#         clock figure cannot drift apart
# .note = a multi-mode child prints the bound alone: its parent already gave
#         the caller the run-wide clock figure, the sum over every type
######################################################################
print_bound_notice() {
  # a multi-mode child runs under its call's one bound, never a bound of its own
  [[ -n "$BOUND_LEFT" ]] && print_tree_branch "bound" "$(get_bound_label "$BOUND_SECONDS" "$BOUND_SOURCE"), shared by the whole call" && return 0
  print_tree_branch "bound" "$(get_bound_label "$BOUND_SECONDS" "$BOUND_SOURCE")"
  [[ "$MULTI_CHILD" == "true" ]] && return 0
  echo "   │  └─ let your shell call run past $(get_bound_shell_clock "$BOUND_SECONDS" 1)s, or its own clock ends this run first"
}

######################################################################
# .what = the suites a cut run reported slow, slowest first: `<secs>s <path>`
# .why  = a cut names the slow suites, so the caller knows where to look
# .note = jest tags a suite with its time only past its slow threshold (5s);
#         a suite with no tag reported fast, so it is left out
# usage: get_cut_suites_slow <log>...
######################################################################
get_cut_suites_slow() {
  grep -hE '^(PASS|FAIL) ' "$@" 2>/dev/null \
    | sed -nE 's/^(PASS|FAIL) (.* )?([^ ]+\.(tsx?|jsx?)) \(([0-9.]+) s\)$/\5 \3/p' \
    | sort -rn -k1,1 \
    | awk '{ print $1 "s " $2 }' || true
}

######################################################################
# .what = the suites in scope that never reported before the cut
# .why  = the suite the cut stopped never prints a result line, so the
#         slowest suite hides here: in flight, or queued behind one
# usage: get_cut_suites_unfinished <files_absolute> <log>...
######################################################################
get_cut_suites_unfinished() {
  local files="$1" file rel reported
  shift
  reported=$(grep -hE '^(PASS|FAIL) ' "$@" 2>/dev/null || true)
  while IFS= read -r file; do
    [[ -z "$file" ]] && continue
    rel="${file#"$REPO_ROOT"/}"
    grep -qF -- " $rel" <<< "$reported" || echo "$rel"
  done <<< "$files"
  return 0
}

######################################################################
# .what = the slowest suites branch of a cut: unfinished first, then the slow
# .why  = the caller's first move on a cut is to find the slow suite; the cut
#         names it so no log read is owed to start
# usage: print_cut_suites (reads CUT_SUITES_UNFINISHED, CUT_SUITES_SLOW)
######################################################################
print_cut_suites() {
  local -a rows=()
  local line count_unfinished=0
  while IFS= read -r line; do
    [[ -z "$line" ]] && continue
    count_unfinished=$((count_unfinished + 1))
    [[ $count_unfinished -le 3 ]] && rows+=("⏳ $line (unfinished at the cut)")
  done <<< "$CUT_SUITES_UNFINISHED"
  [[ $count_unfinished -gt 3 ]] && rows+=("⏳ +$((count_unfinished - 3)) more unfinished")
  while IFS= read -r line; do
    [[ -z "$line" ]] && continue
    [[ ${#rows[@]} -ge 6 ]] && break
    rows+=("$line")
  done <<< "$CUT_SUITES_SLOW"

  # a cut before any suite reported, with no file list, names none
  if [[ ${#rows[@]} -eq 0 ]]; then
    echo "      ├─ slowest suites: none reported before the cut; Read the log"
    return 0
  fi
  echo "      ├─ slowest suites"
  local i
  for i in "${!rows[@]}"; do
    [[ $i -lt $((${#rows[@]} - 1)) ]] && echo "      │  ├─ ${rows[$i]}" && continue
    echo "      │  └─ ${rows[$i]}"
  done
}

output_cut_at_bound() {
  local rel_stdout="$1"
  local rel_stderr="$2"
  local progressive="$3"

  # the whole frame opens with its own header and tree
  if [[ "$progressive" != "true" ]]; then
    print_turtle_header "woah, too slow..."
    print_tree_start "git.repo.test $DISPLAY_ARGS"
    [[ -n "$KEYRACK_STATUS" ]] && print_tree_branch "keyrack" "$KEYRACK_STATUS"
    [[ -n "$SCOPE_PREVIEW_OUTPUT" ]] && echo "$SCOPE_PREVIEW_OUTPUT"
    print_bound_notice
    echo "   ├─ status"
  fi

  # the cut, the logs, the owner
  echo "   │  └─ ⏱️ too slow (${TOTAL_ELAPSED}s)"
  echo "   ├─ log"
  echo "   │  ├─ stdout: $rel_stdout"
  echo "   │  └─ stderr: $rel_stderr"
  echo "   └─ ✋ ConstraintError: woah, too slow — past the ${BOUND_SECONDS}s bound (${BOUND_SOURCE})${BOUND_LEFT:+, for the whole call}"
  echo "      ├─ no call may pass the $((GIT_REPO_TEST_BOUND_MAX / 60)) minute budget (${GIT_REPO_TEST_BOUND_MAX}s)"
  echo "      ├─ this speed defect is yours to root cause"
  # only jest types run suites; lint, types, and format are one tool run
  [[ "$WHAT" != "lint" && "$WHAT" != "types" && "$WHAT" != "format" ]] && print_cut_suites
  get_cut_lessons_owner "$WHAT"

  # the next moves
  echo ""
  echo "🥥 did you know?"
  get_cut_lessons_next "$WHAT"
  echo "   └─ no call may run past ${GIT_REPO_TEST_BOUND_MAX}s: make the suite fast, never the bound wide"
}

######################################################################
# .what = the owner's lessons for a cut, shaped to the test type
# .why  = jest suites (unit, integration, acceptance) slow down in setup and
#         waits and skip their teardown on a cut; lint, types, and format are
#         one tool run, with no suite files and no teardown
######################################################################
get_cut_lessons_owner() {
  local test_type="$1"
  if [[ "$test_type" == "lint" || "$test_type" == "types" || "$test_type" == "format" ]]; then
    echo "      └─ find why the $test_type tool is slow: the files it scans, its config, its cache"
    return
  fi
  echo "      ├─ fix why it is slow: shared setup, real waits, redundant calls"
  echo "      └─ a cut skips jest teardown: a server the suite detached may still run"
}

######################################################################
# .what = the next moves for a cut, shaped to the test type
# .why  = only jest types take --scope and RESNAP; a lint run gets neither, so
#         a bisect or resnap hint there would be advice that cannot work
######################################################################
get_cut_lessons_next() {
  local test_type="$1"
  if [[ "$test_type" == "lint" || "$test_type" == "types" || "$test_type" == "format" ]]; then
    echo "   ├─ time the tool alone: npm run test:$test_type"
    return
  fi
  echo "   ├─ start with the slowest suites above: an unfinished one was in flight or queued at the cut"
  echo "   ├─ or bisect it: rerun with --scope over half the files, then half again"
  [[ "$RESNAP" == "true" ]] && echo "   ├─ snapshots may be partly written: rerun --resnap once the suite is fast"
  return 0
}

######################################################################
# .what = how many of a multi-mode call's types run a suite under the bound
# .why  = lint, types, and format always run; a jest type runs only in apply,
#         and in plan mode only previews its files, under no bound
######################################################################
get_multi_bound_runs() {
  local runs=0 test_type
  for test_type in "${WHAT_TYPES[@]}"; do
    if [[ "$MODE" == "apply" || "$test_type" == "lint" || "$test_type" == "types" || "$test_type" == "format" ]]; then
      runs=$((runs + 1))
    fi
  done
  echo "$runs"
}

######################################################################
# .what = the cut a multi-mode call meets before a type starts
# .why  = the types before it spent the whole bound; the type left over
#         never runs, and the call ends as any cut does
# usage: output_multi_cut_at_bound <test_type>
######################################################################
output_multi_cut_at_bound() {
  print_tree_start "git.repo.test --what $1"
  echo "   └─ ✋ ConstraintError: woah, too slow — past the ${BOUND_SECONDS}s bound (${BOUND_SOURCE}), for the whole call"
  echo "      ├─ this speed defect is yours to root cause"
  echo "      └─ the types before $1 spent the whole bound, so $1 never ran"
  echo ""
  echo "🥥 did you know?"
  echo "   ├─ run one type at a time to see which one is slow"
  echo "   └─ no call may run past ${GIT_REPO_TEST_BOUND_MAX}s: make the suite fast, never the bound wide"
}

######################################################################
# .what = the types a multi-mode call never ran, once one type stopped it
# .why  = the call header counts the types that would run; a stop must say
#         which of them did not, or the count reads as a whole run
# usage: output_multi_types_not_run <test_type_that_stopped>
######################################################################
output_multi_types_not_run() {
  local stopped="$1" seen=false test_type
  local -a not_run=()
  for test_type in "${WHAT_TYPES[@]}"; do
    [[ "$seen" == "true" ]] && not_run+=("$test_type")
    [[ "$test_type" == "$stopped" ]] && seen=true
  done
  [[ ${#not_run[@]} -eq 0 ]] && return 0
  echo ""
  print_tree_start "git.repo.test $DISPLAY_ARGS"
  echo "   └─ 🌙 not run: ${not_run[*]} (the call stopped at $stopped)"
}

######################################################################
# handle multi-mode (comma-separated or "all")
# just loop and run each type as separate invocation
######################################################################
if [[ "$MULTI_MODE" == "true" ]]; then
  SCRIPT_PATH="${BASH_SOURCE[0]}"
  MULTI_EXIT_CODE=0

  # emit turtle header once for multi-mode
  print_turtle_header "lets ride..."

  # the bound holds for the whole call: the types share it, each gets what is left
  # .note = only the types that run a suite count; a jest type in plan mode only previews
  BOUND_RUNS=$(get_multi_bound_runs)
  if [[ "$BOUND_RUNS" -gt 0 ]]; then
    print_tree_start "git.repo.test $DISPLAY_ARGS"
    echo "   └─ bound: $(get_bound_label "$BOUND_SECONDS" "$BOUND_SOURCE"), for the whole call, $BOUND_RUNS of ${#WHAT_TYPES[@]} types run"
    echo "      └─ let your shell call run past $(get_bound_shell_clock "$BOUND_SECONDS" "$BOUND_RUNS")s, or its own clock ends this run first"
    echo ""
  fi
  MULTI_STARTED_AT=$(date +%s)

  for test_type in "${WHAT_TYPES[@]}"; do
    # build args for this type
    type_args=("--what" "$test_type")
    for scope_item in "${SCOPES[@]}"; do
      type_args+=("--scope" "$scope_item")
    done
    [[ -n "$MODE" ]] && type_args+=("--mode" "$MODE")
    [[ "$RESNAP" == "true" ]] && type_args+=("--resnap")
    [[ "$THOROUGH" == "true" ]] && type_args+=("--thorough")
    [[ "$LOG_MODE" != "auto" ]] && type_args+=("--log" "$LOG_MODE")
    [[ -n "$WHEN" ]] && type_args+=("--when" "$WHEN")
    # carry an explicit bound to each child; a child with none applies the default itself
    [[ "$BOUND_SOURCE" == "--timeout" ]] && type_args+=("--timeout" "$BOUND_SECONDS")
    # each child runs under what the call has left of its bound
    bound_left=$(get_bound_left "$BOUND_SECONDS" "$MULTI_STARTED_AT")
    if [[ "$bound_left" -le 0 ]]; then
      output_multi_cut_at_bound "$test_type" | emit_to_both
      exit 2
    fi
    type_args+=("--_bound-left" "$bound_left")
    # pass --against and --env for acceptance tests (required by acceptance)
    if [[ "$test_type" == "acceptance" ]]; then
      [[ -n "$AGAINST" ]] && type_args+=("--against" "$AGAINST")
      [[ -n "$ENV_NAME" ]] && type_args+=("--env" "$ENV_NAME")
    fi
    [[ ${#REST_ARGS[@]} -gt 0 ]] && type_args+=("--" "${REST_ARGS[@]}")

    # run this type (output goes directly to stdout/stderr)
    # pass --_multi-child to suppress turtle header in child
    # .note = the child runs in the background and is awaited, so this parent's
    #         INT/TERM/HUP trap can fire mid-run and forward the abort to it
    bash "$SCRIPT_PATH" "${type_args[@]}" --_multi-child &
    MULTI_CHILD_PID=$!
    wait "$MULTI_CHILD_PID" || MULTI_EXIT_CODE=$?
    MULTI_CHILD_PID=""

    # stop on first failure, and name the types that never ran
    if [[ $MULTI_EXIT_CODE -ne 0 ]]; then
      not_run_notice=$(output_multi_types_not_run "$test_type")
      [[ -n "$not_run_notice" ]] && echo "$not_run_notice" | emit_to_both
      exit $MULTI_EXIT_CODE
    fi

    # blank line between types, none after the last
    [[ "$test_type" != "${WHAT_TYPES[${#WHAT_TYPES[@]}-1]}" ]] && echo ""
  done

  exit $MULTI_EXIT_CODE
fi

######################################################################
# run single test type (non-all)
######################################################################

# for types/format/lint, plan mode has no meaning - treat as apply
if [[ "$MODE" == "plan" ]] && [[ "$WHAT" == "types" || "$WHAT" == "format" || "$WHAT" == "lint" ]]; then
  MODE="apply"
fi

######################################################################
# handle plan mode for jest-based tests
######################################################################
if [[ "$MODE" == "plan" ]]; then
  # determine local_scope for file count check
  # - use first path pattern if any, since jest --listTests filters by path
  # - use "." if no path patterns (name:// doesn't filter file list)
  local_scope="."
  if [[ ${#PATH_PATTERNS[@]} -gt 0 ]]; then
    local_scope="${PATH_PATTERNS[0]}"
  fi

  # get file count
  SCOPE_FILE_COUNT=$(get_scope_file_count "$WHAT" "$local_scope")

  # if count check failed, fall back to apply mode with warning
  if [[ "$SCOPE_FILE_COUNT" == "-1" ]]; then
    _output=$(
      print_turtle_header "hold up..."
      print_tree_start "git.repo.test $DISPLAY_ARGS"
      echo "   └─ warning: could not list matched files"
      echo ""
      echo "hint: jest --listTests may have failed"
      echo "      try: rhx git.repo.test --what $WHAT --mode apply"
    )
    echo "$_output"
    exit 1
  fi

  # handle 0 matches
  if [[ "$SCOPE_FILE_COUNT" == "0" ]]; then
    _output=$(
      print_turtle_header "bummer dude..."
      print_tree_start "git.repo.test $DISPLAY_ARGS"
      scope_display="all"
      if [[ ${#SCOPES[@]} -gt 0 ]]; then
        scope_display=$(format_scope_display "${SCOPES[@]}")
      fi
      echo "   ├─ scope: $scope_display"
      echo "   │  └─ matched: 0 files"
      echo "   └─ error: no files matched"
      echo ""
      if [[ ${#SCOPES[@]} -gt 0 ]]; then
        echo "hint: check the scope pattern or try without --scope"
      else
        echo "hint: check that test files exist for --what $WHAT"
      fi
    )
    echo "$_output"      # stdout
    echo "$_output" >&2  # stderr
    exit 2
  fi

  # get the actual file list
  FILES_OUTPUT=$(get_scope_files "$WHAT" "$local_scope")

  # build scope display (join all scopes or show "all")
  SCOPE_DISPLAY="all"
  if [[ ${#SCOPES[@]} -gt 0 ]]; then
    SCOPE_DISPLAY=$(format_scope_display "${SCOPES[@]}")
  fi

  # output plan mode result
  output_plan_mode "$DISPLAY_ARGS" "$SCOPE_DISPLAY" "$SCOPE_MODE" "$SCOPE_FILE_COUNT" "$FILES_OUTPUT" "$RESNAP"

  # done - plan mode complete
  exit 0
fi

######################################################################
# apply mode: run tests
######################################################################

# emit progressive header immediately (skip if multi-child)
if [[ "$MULTI_CHILD" != "true" ]]; then
  print_turtle_header "lets ride..."
fi
print_tree_start "git.repo.test $DISPLAY_ARGS"

# show keyrack status if applicable
if [[ -n "$KEYRACK_STATUS" ]]; then
  print_tree_branch "keyrack" "$KEYRACK_STATUS"
fi

# show scope preview if applicable and failfast if 0 matches or check failed
SCOPE_PREVIEW_OUTPUT=""
SCOPE_FILE_COUNT=""
if [[ ${#SCOPES[@]} -gt 0 ]] && [[ "$WHAT" != "lint" ]]; then
  # determine local_scope for file count check
  # - use first path pattern if any, since jest --listTests filters by path
  # - use "." if no path patterns (name:// doesn't filter file list)
  local_scope="."
  if [[ ${#PATH_PATTERNS[@]} -gt 0 ]]; then
    local_scope="${PATH_PATTERNS[0]}"
  fi
  SCOPE_FILE_COUNT=$(get_scope_file_count "$WHAT" "$local_scope")

  # failfast if scope check failed (can't verify scope without jest --listTests)
  if [[ "$SCOPE_FILE_COUNT" == "-1" ]]; then
    {
      echo "   ├─ status: malfunction"
      echo "   └─ error: cannot verify scope - jest --listTests failed"
      echo ""
      echo "hint: ensure jest is installed and supports --listTests"
    } | emit_to_both
    exit 1
  fi

  # get files for display
  SCOPE_FILES=$(get_scope_files "$WHAT" "$local_scope")

  # build scope display (join all scopes)
  SCOPE_DISPLAY=$(format_scope_display "${SCOPES[@]}")

  # show preview
  SCOPE_PREVIEW_OUTPUT=$(preview_scope_matches "$SCOPE_DISPLAY" "$SCOPE_FILE_COUNT" "$SCOPE_FILES")
  echo "$SCOPE_PREVIEW_OUTPUT"

  # failfast if scope matched 0 files
  if [[ "$SCOPE_FILE_COUNT" == "0" ]]; then
    output_no_tests "true" "true" "false"
    output_no_tests "false" "true" "false" >&2
    exit 2
  fi
fi

# show the bound before the run, so the fuse is known before it fires; and tell the
# caller its own clock must outlast it, or the caller's clock ends the run first
print_bound_notice

# capture start time for total elapsed
RUN_START_TIME=$(date +%s)

# start timer
start_timer "status"

# run test
NPM_EXIT_CODE=0
run_single_test "$WHAT" "$TEMP_STDOUT" "$TEMP_STDERR" || NPM_EXIT_CODE=$?

# stop timer and calculate total elapsed
stop_timer
RUN_END_TIME=$(date +%s)
TOTAL_ELAPSED=$((RUN_END_TIME - RUN_START_TIME))

# parse output (initialize jest vars for lint to avoid unbound var)
JEST_NO_TESTS=false
JEST_SUITES=""
JEST_PASSED=""
JEST_FAILED=""
JEST_SKIPPED=""
JEST_TOTAL=""
JEST_TIME=""

if [[ "$WHAT" != "lint" ]]; then
  # jest 30 outputs stats to stdout (older versions used stderr)
  # try stdout first, fall back to stderr for compatibility
  parse_jest_output "$TEMP_STDOUT"
  if [[ -z "$JEST_SUITES" ]]; then
    parse_jest_output "$TEMP_STDERR"
  fi

  # also check stdout for "No tests found" (jest with --passWithNoTests exits 0)
  if grep -qE "^No tests found" "$TEMP_STDOUT"; then
    JEST_NO_TESTS=true
  fi
fi

# relative log paths for display
REL_STDOUT_LOG="$LOG_DIR/${ISOTIME}.stdout.log"
REL_STDERR_LOG="$LOG_DIR/${ISOTIME}.stderr.log"
######################################################################
# check for a cut at the bound
# first of all checks: a cut-short run's partial output must not read as
# "no tests" or a plain failure. the slow suite is the caller's to fix → exit 2
######################################################################
if [[ "$BOUND_OUTCOME" == "fired" ]]; then
  # persist logs
  cp "$TEMP_STDOUT" "$STDOUT_LOG"
  cp "$TEMP_STDERR" "$STDERR_LOG"

  # name the slowest suites: those that never reported, then those jest tagged slow
  CUT_SUITES_SLOW=$(get_cut_suites_slow "$TEMP_STDOUT" "$TEMP_STDERR")
  CUT_SUITES_UNFINISHED=""
  if [[ "$WHAT" != "lint" && "$WHAT" != "types" && "$WHAT" != "format" ]]; then
    CUT_SUITES_UNFINISHED=$(get_cut_suites_unfinished "$(get_scope_files "$WHAT" "${PATH_PATTERNS[0]:-.}")" "$TEMP_STDOUT" "$TEMP_STDERR")
  fi

  # stdout continues the progressive tree; stderr gets the whole frame
  output_cut_at_bound "$REL_STDOUT_LOG" "$REL_STDERR_LOG" "true"
  output_cut_at_bound "$REL_STDOUT_LOG" "$REL_STDERR_LOG" "false" >&2

  exit 2
fi

######################################################################
# check for no tests matched
######################################################################
if [[ "$JEST_NO_TESTS" == "true" ]]; then
  if [[ ${#SCOPES[@]} -gt 0 ]]; then
    # scope was specified but matched zero files = constraint error
    output_no_tests "true" "true" "true"
    output_no_tests "false" "true" "true" >&2
    exit 2
  else
    # no scope, zero tests due to --changedSince = success, so stdout alone
    output_no_tests "true" "false" "true"
    exit 0
  fi
fi

######################################################################
# check for name pattern with zero tests matched
# jest passes with 0 tests when --testNamePattern yields no matches
# (skipped tests don't count - only passed + failed = tests that ran)
######################################################################
if [[ ${#NAME_PATTERNS[@]} -gt 0 ]] && [[ "$NPM_EXIT_CODE" -eq 0 ]]; then
  TESTS_RAN=$((${JEST_PASSED:-0} + ${JEST_FAILED:-0}))
  if [[ "$TESTS_RAN" -eq 0 ]]; then
    output_no_tests "true" "true" "true"
    output_no_tests "false" "true" "true" >&2
    exit 2
  fi
fi

######################################################################
# determine result
######################################################################
HAS_ERRORS=false
IS_MALFUNCTION=false

# check for npm failure
if [[ $NPM_EXIT_CODE -ne 0 ]]; then
  HAS_ERRORS=true
  # check if malfunction (npm ERR!, or a fuse that could not hold the run) vs test failure
  if grep -q "npm ERR!" "$TEMP_STDERR" || [[ "$BOUND_OUTCOME" == "broken" ]]; then
    IS_MALFUNCTION=true
  fi
fi

# for lint on success, double-check output for errors
if [[ "$HAS_ERRORS" == "false" ]] && [[ "$WHAT" == "lint" ]]; then
  ERROR_COUNT=$(parse_lint_output "$TEMP_STDOUT")
  if [[ "$ERROR_COUNT" -gt 0 ]]; then
    HAS_ERRORS=true
  fi
fi

######################################################################
# output and exit
######################################################################
if [[ "$HAS_ERRORS" == "false" ]]; then
  # persist logs only if --log always
  if [[ "$LOG_MODE" == "always" ]]; then
    cp "$TEMP_STDOUT" "$STDOUT_LOG"
    cp "$TEMP_STDERR" "$STDERR_LOG"
  fi
  output_success "$WHAT" "$REL_STDOUT_LOG" "$REL_STDERR_LOG" "true" "$TOTAL_ELAPSED"
  exit 0
else
  # persist logs
  cp "$TEMP_STDOUT" "$STDOUT_LOG"
  cp "$TEMP_STDERR" "$STDERR_LOG"

  # emit final status to stdout (progressive mode continues)
  if [[ "$IS_MALFUNCTION" == "true" ]]; then
    output_failure "$WHAT" "$REL_STDOUT_LOG" "$REL_STDERR_LOG" "true" "true" "$TOTAL_ELAPSED"
    cat "$TEMP_STDERR"
  else
    output_failure "$WHAT" "$REL_STDOUT_LOG" "$REL_STDERR_LOG" "false" "true" "$TOTAL_ELAPSED"
  fi

  # emit complete output to stderr for error streams
  # (includes header that was already printed to stdout)
  {
    print_turtle_header "bummer dude..."
    print_tree_start "git.repo.test $DISPLAY_ARGS"
    if [[ -n "$KEYRACK_STATUS" ]]; then
      print_tree_branch "keyrack" "$KEYRACK_STATUS"
    fi
    if [[ -n "$SCOPE_PREVIEW_OUTPUT" ]]; then
      echo "$SCOPE_PREVIEW_OUTPUT"
    fi
    # the same tree stdout drew: the bound, then the status branch the result closes
    print_bound_notice
    echo "   ├─ status"
    if [[ "$IS_MALFUNCTION" == "true" ]]; then
      output_failure "$WHAT" "$REL_STDOUT_LOG" "$REL_STDERR_LOG" "true" "true" "$TOTAL_ELAPSED"
      cat "$TEMP_STDERR"
    else
      output_failure "$WHAT" "$REL_STDOUT_LOG" "$REL_STDERR_LOG" "false" "true" "$TOTAL_ELAPSED"
    fi
  } >&2

  if [[ "$IS_MALFUNCTION" == "true" ]]; then
    exit 1
  else
    exit 2
  fi
fi
