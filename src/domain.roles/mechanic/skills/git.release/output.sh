#!/usr/bin/env bash
######################################################################
# .what = turtle vibes output utils for git.release skill
#
# .why  = consistent, fun output format for release operations
#         - sources shared turtle output from git.commit
#         - adds release-specific status functions
#         - detects tty for output simplification
#
# usage:
#   source output.sh
#   print_release_header "turtle/feature-x" "main"
#   print_check_status "passed" 3
#   print_automerge_status "enabled"
######################################################################

# get skill directory
SKILL_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# source shared turtle output from git.commit
source "$SKILL_DIR/../git.commit/output.sh"

# detect tty for output mode
IS_TTY=false
if [ -t 1 ]; then
  IS_TTY=true
fi

######################################################################
# print release header
# usage: print_release_header "branch/title"
######################################################################
print_release_header() {
  local title="$1"
  echo "🌊 release: $title"
}

######################################################################
# print check status line
# usage: print_check_status "passed|failed|progress" [count] [is_last]
######################################################################
print_check_status() {
  local status="$1"
  local count="${2:-}"
  local is_last="${3:-false}"

  local prefix="├─"
  if [[ "$is_last" == "true" ]]; then
    prefix="└─"
  fi

  case "$status" in
    passed)
      echo "   $prefix 👌 all checks passed"
      ;;
    failed)
      if [[ -n "$count" ]]; then
        echo "   $prefix ⚓ $count check(s) failed"
      else
        echo "   $prefix ⚓ checks failed"
      fi
      ;;
    progress)
      if [[ -n "$count" ]]; then
        echo "   $prefix 🐢 $count check(s) in progress"
      else
        echo "   $prefix 🐢 checks in progress"
      fi
      ;;
  esac
}

######################################################################
# print automerge status line
# usage: print_automerge_status "enabled|unfound|merged" [extra] [is_last]
######################################################################
print_automerge_status() {
  local status="$1"
  local extra="${2:-}"
  local is_last="${3:-false}"

  local prefix="├─"
  if [[ "$is_last" == "true" ]]; then
    prefix="└─"
  fi

  case "$status" in
    enabled)
      if [[ -n "$extra" ]]; then
        echo "   $prefix 🌴 automerge enabled [added]"
      else
        echo "   $prefix 🌴 automerge enabled [found]"
      fi
      ;;
    unfound)
      echo "   $prefix 🌴 automerge unfound (use --apply to add)"
      ;;
    merged)
      # merged is always last (no further actions possible)
      echo "   └─ 🌴 already merged"
      ;;
  esac
}

######################################################################
# print watch header (starts watch tree)
# usage: print_watch_header
######################################################################
print_watch_header() {
  echo "   └─ 🥥 let's watch"
}

######################################################################
# print watch poll line (shows poll cycle in watch tree)
# usage: print_watch_poll message action_time watched_time [is_last]
######################################################################
print_watch_poll() {
  local message="$1"
  local action_time="$2"
  local watched_time="$3"
  local is_last="${4:-false}"

  if [[ "$is_last" == "true" ]]; then
    echo "      └─ 💤 $message, ${action_time} in action, ${watched_time} watched"
  else
    echo "      ├─ 💤 $message, ${action_time} in action, ${watched_time} watched"
  fi
}

######################################################################
# print watch result (terminal state in watch tree)
# usage: print_watch_result "done|failed|timeout" [details]
######################################################################
print_watch_result() {
  local status="$1"
  local details="${2:-}"

  case "$status" in
    done)
      if [[ -n "$details" ]]; then
        echo "      └─ ✨ done! $details"
      else
        echo "      └─ ✨ done!"
      fi
      ;;
    failed)
      if [[ -n "$details" ]]; then
        echo "      └─ ⚓ failed: $details"
      else
        echo "      └─ ⚓ failed"
      fi
      ;;
    timeout)
      echo "      └─ ⏰ timeout after 15 minutes"
      ;;
  esac
}

######################################################################
# print transition between transports
# usage: print_transition [message]
######################################################################
print_transition() {
  local message="${1:-and then...}"
  echo ""
  echo "🫧 $message"
  echo ""
}

######################################################################
# print rebase status line
# usage: print_rebase_status [has_conflicts]
######################################################################
print_rebase_status() {
  local has_conflicts="${1:-false}"

  if [[ "$has_conflicts" == "true" ]]; then
    echo "   ├─ 🐚 needs rebase, has conflicts"
  else
    echo "   ├─ 🐚 needs rebase"
  fi
  echo -e "   │  └─ \033[2mhint: rhx git.branch.rebase begin\033[0m"
}

######################################################################
# print no PR status
# usage: print_no_pr_status "branch" [unpushed_count]
# .note = an empty count means unknown (no origin ref to count against);
#         the line is omitted then, since this render only guides a push
######################################################################
print_no_pr_status() {
  local branch="$1"
  local unpushed="${2:-0}"

  echo "🫧 no open branch pr"
  if [[ "$unpushed" -gt 0 ]]; then
    echo "   ├─ $branch"
    echo "   └─ $unpushed unpushed commit(s)"
  else
    echo "   └─ $branch"
  fi
  # the next move is a coconut, apart from the diagnosis (rule.require.coconut-hints)
  print_coconut_hint "push the branch, and the push opens its pr" \
    "rhx git.commit.push --mode apply"
}

######################################################################
# emit no PR refusal
# .what = the crickets render for a branch with no pr, on both streams
# .why  = it is a constraint (exit 2), and a refusal must reach stderr too
#
# usage: emit_no_pr_refusal "branch" [unpushed_count]
######################################################################
emit_no_pr_refusal() {
  local refusal
  refusal=$(
    print_turtle_header "crickets..."
    print_no_pr_status "$@"
  )
  echo "$refusal"
  echo "$refusal" >&2
}

######################################################################
# print failed check with link
# usage: print_failed_check "name" "url" "message" [is_last]
######################################################################
print_failed_check() {
  local name="$1"
  local url="$2"
  local message="$3"
  local is_last="${4:-false}"

  if [[ "$is_last" == "true" ]]; then
    echo "   │  └─ 🔴 $name"
    echo "   │        ├─ $url"
    echo "   │        └─ $message"
  else
    echo "   │  ├─ 🔴 $name"
    echo "   │  │     ├─ $url"
    echo "   │  │     └─ $message"
  fi
}

######################################################################
# print failed check with link and retry result
# matches extant alias pattern: shows 👌 rerun triggered inline
# usage: print_failed_check_with_retry "name" "url" "message" is_last run_id [rerun_result]
# .note = rerun_result is triggered (default), refused, or unrunnable. a refused
#         rerun says so, since gh's reason already went to stderr. an unrunnable
#         check (a commit status, or a check with no actions run) names why no
#         rerun was tried, so each red check says why under --retry
######################################################################
print_failed_check_with_retry() {
  local name="$1"
  local url="$2"
  local message="$3"
  local is_last="${4:-false}"
  local run_id="$5"
  local rerun_result="${6:-triggered}"

  # one fact per branch: the rerun result, then its note as a child
  local rerun_line="👌 rerun triggered"
  local rerun_note=""
  if [[ "$rerun_result" == "refused" ]]; then
    rerun_line="✋ rerun refused by gh"
    rerun_note="gh's reason is on stderr"
  fi
  if [[ "$rerun_result" == "unrunnable" ]]; then
    rerun_line="✋ no rerun tried: not a github actions run"
    rerun_note="rerun it where it was posted"
  fi

  if [[ "$is_last" == "true" ]]; then
    echo "   │  └─ 🔴 $name"
    echo "   │        ├─ $url"
    echo "   │        ├─ $message"
    echo "   │        └─ $rerun_line"
    [[ -n "$rerun_note" ]] && echo "   │           └─ $rerun_note"
  else
    echo "   │  ├─ 🔴 $name"
    echo "   │  │     ├─ $url"
    echo "   │  │     ├─ $message"
    echo "   │  │     └─ $rerun_line"
    [[ -n "$rerun_note" ]] && echo "   │  │        └─ $rerun_note"
  fi
  return 0
}

######################################################################
# print in-progress count inside failure block
# usage: print_progress_in_failure [count]
######################################################################
print_progress_in_failure() {
  local count="${1:-}"

  if [[ -n "$count" ]]; then
    echo "   │  └─ 🟡 $count check(s) still in progress"
  else
    echo "   │  └─ 🟡 checks still in progress"
  fi
}

######################################################################
# print hint line (last item in tree)
# usage: print_hint "message"
######################################################################
print_hint() {
  local message="$1"
  echo -e "   └─ \033[2mhint: $message\033[0m"
}

######################################################################
# print hint line (not last item - has more below)
# usage: print_hint_branch "message"
######################################################################
print_hint_branch() {
  local message="$1"
  echo -e "   ├─ \033[2mhint: $message\033[0m"
}

######################################################################
# print retry hint (uses branch - expects errors hint to follow)
# usage: print_retry_hint
######################################################################
print_retry_hint() {
  print_hint_branch "use --retry to rerun failed workflows"
}

######################################################################
# print errors hint
# usage: print_errors_hint
######################################################################
print_errors_hint() {
  print_hint "use rhx show.gh.test.errors to see test output"
}

######################################################################
# print apply hint
# usage: print_apply_hint
######################################################################
print_apply_hint() {
  print_hint "use --apply to enable automerge and watch"
}

######################################################################
# print tag workflow status
# usage: print_tag_status "name" "status" [elapsed]
######################################################################
print_tag_status() {
  local name="$1"
  local status="$2"
  local elapsed="${3:-}"

  case "$status" in
    passed)
      if [[ -n "$elapsed" ]]; then
        echo "      └─ 👌 $name completed after $elapsed"
      else
        echo "      └─ 👌 $name completed"
      fi
      ;;
    failed)
      echo "      ├─ 🔴 $name failed"
      echo -e "      └─ \033[2mhint: use --retry to rerun failed workflows\033[0m"
      ;;
    progress)
      echo "      └─ 🟡 $name in progress"
      ;;
  esac
}

######################################################################
# watch-context output functions
# same as regular functions but with watch-level indentation
# (used inside the 🥥 let's watch tree)
######################################################################

######################################################################
# print check status line in watch context
# usage: print_watch_check_status "failed" [count]
######################################################################
print_watch_check_status() {
  local status="$1"
  local count="${2:-}"

  case "$status" in
    failed)
      if [[ -n "$count" ]]; then
        echo "      ├─ ⚓ $count check(s) failed"
      else
        echo "      ├─ ⚓ checks failed"
      fi
      ;;
  esac
}

######################################################################
# print failed check with link in watch context
# usage: print_watch_failed_check "name" "url" "message" [is_last]
######################################################################
print_watch_failed_check() {
  local name="$1"
  local url="$2"
  local message="$3"
  local is_last="${4:-false}"

  if [[ "$is_last" == "true" ]]; then
    echo "      │  └─ 🔴 $name"
    echo "      │        ├─ $url"
    echo "      │        └─ $message"
  else
    echo "      │  ├─ 🔴 $name"
    echo "      │  │     ├─ $url"
    echo "      │  │     └─ $message"
  fi
}

######################################################################
# print in-progress count inside failure block in watch context
# usage: print_watch_progress_in_failure [count]
######################################################################
print_watch_progress_in_failure() {
  local count="${1:-}"

  if [[ -n "$count" ]]; then
    echo "      │  └─ 🟡 $count check(s) still in progress"
  else
    echo "      │  └─ 🟡 checks still in progress"
  fi
}

######################################################################
# print retry hint in watch context (branch - errors hint follows)
# usage: print_watch_retry_hint
######################################################################
print_watch_retry_hint() {
  echo -e "      ├─ \033[2mhint: use --retry to rerun failed workflows\033[0m"
}

######################################################################
# print errors hint in watch context (last item)
# usage: print_watch_errors_hint
######################################################################
print_watch_errors_hint() {
  echo -e "      └─ \033[2mhint: use rhx show.gh.test.errors to see test output\033[0m"
}

######################################################################
# await-context output functions
# used inside the 🫧 and then... transition for artifact await
# 3-space indent (one level under 🫧)
######################################################################

######################################################################
# .what = emit poll line for await transition
# .why  = shows progress while await is pending
#
# usage: print_await_poll elapsed_seconds [is_last]
######################################################################
print_await_poll() {
  local elapsed_seconds="$1"
  local is_last="${2:-false}"

  local prefix="├─"
  if [[ "$is_last" == "true" ]]; then
    prefix="└─"
  fi

  echo "   $prefix 💤 ${elapsed_seconds}s in await"
}

######################################################################
# .what = emit result line for await transition
# .why  = shows final state: found or timeout with artifact name
#
# usage: print_await_result "found|timeout" [elapsed_or_artifact] [timeout_seconds]
#   found: print_await_result found 15
#   timeout: print_await_result timeout "release pr" 90
######################################################################
print_await_result() {
  local status="$1"

  case "$status" in
    found)
      local elapsed="$2"
      echo "   └─ ✨ found! after ${elapsed}s"
      ;;
    timeout)
      local artifact_display="$2"
      local timeout_seconds="${3:-90}"
      echo "   └─ ⚓ $artifact_display did not appear in ${timeout_seconds}s"
      ;;
  esac
}

######################################################################
# .what = emit workflow status nested tree
# .why  = shows release-please workflow status on timeout for diagnostics
#
# usage: print_workflow_status name url status
#   print_workflow_status "release-please" "https://..." "failed"
#   print_workflow_status "release-please" "" "not_found"
######################################################################
print_workflow_status() {
  local name="$1"
  local url="$2"
  local status="$3"

  echo "      └─ 🔴 $name"
  if [[ -n "$url" ]]; then
    echo "            ├─ $url"
    echo "            └─ $status"
  else
    echo "            └─ $status"
  fi
}
