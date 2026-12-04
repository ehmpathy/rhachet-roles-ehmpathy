#!/usr/bin/env bash
######################################################################
# .what = release to main or prod with plan/apply pattern
#
# .why  = automates the release workflow:
#         - merge feature branch pr to main
#         - full release cycle: merge → watch CI → tag → deploy
#         - wraps extant git release alias with turtle vibes
#
# usage (the normal, safe way — prefer these):
#   git.release                                       # plan: show pr status (infers --into based on branch)
#   git.release --watch                               # watch CI without automerge
#   git.release --apply                               # enable automerge and watch
#   git.release --into prod                           # plan: release your work to prod (THE default way to ship)
#   git.release --into prod --watch                   # watch release CI without automerge
#   git.release --into prod --apply                   # apply: full release cycle (feat -> main -> prod)
#   git.release --retry                               # retry failed workflows
#
# special circumstances ONLY (footgun — prefer --into prod):
#   git.release --from main --into prod          # skip feature branch, release from main
#   git.release --from main --into prod --apply  # apply main release to prod
#
# inference:
#   - on feature branch, no flags: --into main
#   - on main branch, no flags: --into prod
#   - --from main, no --into: --into prod
#
# guarantee:
#   - apply mode requires a git.release.uses stamp (global ∧ org ∧ local),
#     spends one use per apply; a commit grant never ships. a human's approved
#     review of the pr, on its current head, grants the release in place of the
#     stamp: no use is spent, and a global or org block still binds
#   - watches CI until complete or timeout (15 min)
#   - surfaces errors with links and retry hints
#
# note:
#   - MUST run in FOREGROUND (never background)
#   - watches CI interactively, requires TTY for spinner
######################################################################
set -euo pipefail

# mandate GITHUB_TOKEN from keyrack only - never use environment token
unset GITHUB_TOKEN

# get skill directory
SKILL_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# source dependencies
source "$SKILL_DIR/output.sh"
source "$SKILL_DIR/git.release.operations.sh"

# source decomposed operations
source "$SKILL_DIR/git.release._.get_one_goal_from_input.sh"
source "$SKILL_DIR/git.release._.get_all_flags_from_input.sh"
source "$SKILL_DIR/git.release._.get_one_transport_status.sh"
source "$SKILL_DIR/git.release._.emit_transport_status.sh"
source "$SKILL_DIR/git.release._.emit_transport_watch.sh"
source "$SKILL_DIR/git.release._.emit_one_transport_status_exitcode.sh"
source "$SKILL_DIR/git.release._.and_then_await.sh"

######################################################################
# argument parse
######################################################################
TO=""  # inferred by get_one_goal_from_input when not specified
FROM=""  # --from main: skip feature branch requirement
WHY=""  # --why: required articulation when a non-human uses --from main from a feature branch
MODE="plan"
WATCH="false"
RETRY="false"
DIRTY="block"  # default: fail fast if unstaged changes on --mode apply
FROM_PROD="false"  # set by release_to_prod to suppress headers in release_to_main

while [[ $# -gt 0 ]]; do
  case $1 in
    --into)
      TO="$2"
      shift 2
      ;;
    --from)
      FROM="$2"
      shift 2
      ;;
    --why)
      WHY="$2"
      shift 2
      ;;
    --mode)
      MODE="$2"
      shift 2
      ;;
    --apply)
      # alias for --mode apply (implies --watch)
      MODE="apply"
      WATCH="true"
      shift
      ;;
    --watch)
      WATCH="true"
      shift
      ;;
    --retry)
      RETRY="true"
      shift
      ;;
    --dirty)
      DIRTY="$2"
      shift 2
      ;;
    # rhachet passes these - ignore them
    --skill|--repo|--role)
      shift 2
      ;;
    --help|-h)
      echo "usage: git.release [--into main|prod] [--watch] [--apply] [--mode plan|apply] [--retry] [--dirty block|allow]"
      echo "       git.release --from main --into prod   # special-circumstance only"
      echo ""
      echo "  --into prod   full release to prod (the default, safe way to ship your work)"
      echo "  --into main   merge feature branch to main only (stops before prod)"
      echo "  --watch       watch CI without automerge"
      echo "  --apply       enable automerge and watch (alias for --mode apply)"
      echo "  --mode plan   show status only (default)"
      echo "  --mode apply  enable automerge and watch"
      echo "  --retry       rerun failed workflows before watch"
      echo "  --dirty block fail fast if unstaged changes (default)"
      echo "  --dirty allow allow release even with unstaged changes"
      echo ""
      echo "  special circumstances only (footgun — prefer --into prod):"
      echo "  --from main   skip the feature branch, release whatever is on main"
      echo ""
      echo "  the release stamp (git.release.uses):"
      echo "  apply needs a sponsor's stamp — git.release.uses set --quant 1 — and spends"
      echo "  one use at the arm of the merge; --into prod arms both prs on that one use."
      echo "  a commit grant never ships. see the stamp: rhx git.release.uses get"
      echo "  a human's approved review of the pr, on its current head, grants the release"
      echo "  too: no stamp is spent. a global or org block still binds."
      exit 0
      ;;
    *)
      echo "error: unknown argument: $1" >&2
      echo "usage: git.release [--into main|prod] [--watch] [--apply] [--mode plan|apply] [--retry]" >&2
      exit 2
      ;;
  esac
done

######################################################################
# guards
######################################################################

# validate --into value (only if specified)
if [[ -n "$TO" && "$TO" != "main" && "$TO" != "prod" ]]; then
  echo "error: --into must be 'main' or 'prod', got '$TO'" >&2
  exit 2
fi

# validate --mode value
if [[ "$MODE" != "plan" && "$MODE" != "apply" ]]; then
  echo "error: --mode must be 'plan' or 'apply', got '$MODE'" >&2
  exit 2
fi

# validate --dirty value
if [[ "$DIRTY" != "block" && "$DIRTY" != "allow" ]]; then
  echo "error: --dirty must be 'block' or 'allow', got '$DIRTY'" >&2
  exit 2
fi

# note: --from accepts "main" or any branch name (e.g., "turtle/feature-x")
# validation of invalid combinations (e.g., --from main --into main) is done by get_one_goal_from_input

# note: validation of --from main --into main is done by get_one_goal_from_input

# ensure in git repo
if ! git rev-parse --git-dir > /dev/null 2>&1; then
  echo "error: not in a git repository" >&2
  exit 2
fi

######################################################################
# guard: --from main needs a --why when a non-human is on a feature branch
#
# .why = --from main skips your feature branch and releases whatever is
#        already on main. for a non-human this is almost always a mistake:
#        - after --into main merges, release-please takes ~30s to open the
#          fresh release pr; --from main in that window grabs the STALE prior
#          release pr (not yours).
#        - --into prod is safer: it awaits the FRESH release pr for your merge.
#        so we steer non-humans to --into prod unless they articulate --why.
#
# human detection = stdin is a tty, or __I_AM_HUMAN=true (test bypass).
# "on a feature branch" = current branch != default branch (per the vision,
#   goal_from cannot be used here: it collapses to "main" whenever --from main
#   is passed, regardless of the physical branch).
######################################################################
if [[ "$FROM" == "main" ]]; then
  GUARD_CURRENT_BRANCH=$(get_current_branch)
  GUARD_DEFAULT_BRANCH=$(get_default_branch)

  # trim whitespace from --why; empty articulation does not count
  WHY_TRIMMED="$(echo -n "$WHY" | tr -d '[:space:]')"

  # human if stdin is a tty, or explicit test bypass
  IS_HUMAN="false"
  if [[ -t 0 || "${__I_AM_HUMAN:-}" == "true" ]]; then
    IS_HUMAN="true"
  fi

  if [[ "$GUARD_CURRENT_BRANCH" != "$GUARD_DEFAULT_BRANCH" && "$IS_HUMAN" != "true" && -z "$WHY_TRIMMED" ]]; then
    # capture the message once, then emit to BOTH stdout and stderr.
    # note: we avoid `tee /dev/stderr` here — in spawned (non-tty) contexts
    # /dev/stderr may be unopenable, which swallows the message.
    GUARD_MSG="$(
      print_turtle_header "hold up dude..."
      echo "🐚 git.release --from main${TO:+ --into $TO}"
      echo "   └─ ✋ blocked: --from main needs a --why"
      echo ""
      echo "   you're on a feature branch. --from main skips your branch and"
      echo "   releases whatever is already on main — often the stale prior release."
      echo ""
      echo "   ➤ if you just want to ship your work, that's safer:"
      echo "     rhx git.release --into prod"
      echo ""
      echo "   ➤ if you really need --from main (hotfix, recovery), say why:"
      echo "     rhx git.release --from main --into prod --why \"<reason>\""
    )"
    echo "$GUARD_MSG"
    echo "$GUARD_MSG" >&2
    exit 2
  fi
fi

# detect tty for output mode (exported for output.sh)
export IS_TTY="false"
if [ -t 1 ]; then
  export IS_TTY="true"
fi

# check for modified tracked files (apply mode only, unless --dirty allow)
# note: ignores untracked files (??) - only catches modified/deleted/staged tracked files
if [[ "$MODE" == "apply" && "$DIRTY" == "block" ]]; then
  DIRTY_FILES=$(git status --porcelain 2>/dev/null | grep -v '^??' || true)
  if [[ -n "$DIRTY_FILES" ]]; then
    print_turtle_header "hold up dude..."
    if [[ -n "$TO" ]]; then
      echo "🐚 git.release --into $TO --mode apply"
    else
      echo "🐚 git.release --mode apply"
    fi
    echo ""
    echo "   ⚠️  uncommitted changes detected"
    echo "   ├─ you have modified tracked files in your work tree"
    echo "   ├─ release with dirty state is risky (may not match what CI tests)"
    echo "   └─ options:"
    echo "      ├─ commit or stash your changes first"
    echo "      └─ use --dirty allow to release anyway"
    exit 2
  fi
fi

######################################################################
# delay between merges
# shows "💤 Ns delay to await next runners" and waits (unless test mode)
######################################################################
delay_for_next_pr() {
  local seconds="$1"
  local reason="${2:-next runners}"

  echo "💤 ${seconds}s delay to await $reason"

  # skip actual sleep in test mode
  if [[ "${GIT_RELEASE_TEST_MODE:-}" == "true" ]]; then
    return 0
  fi

  # also skip if POLL_INTERVAL is set to 0 (test acceleration)
  if [[ "${GIT_RELEASE_POLL_INTERVAL:-}" == "0" ]]; then
    return 0
  fi

  sleep "$seconds"
}

######################################################################
# keyrack token fetch (apply mode only)
######################################################################
GH_TOKEN=""

fetch_token_if_needed() {
  if [[ "$MODE" == "apply" ]]; then
    GH_TOKEN=$(fetch_github_token)
    if [[ -z "$GH_TOKEN" ]]; then
      {
        print_turtle_header "bummer dude..."
        echo "🔐 github token not found"
        echo "   ├─ run: rhx keyrack unlock --owner ehmpath --prikey ~/.ssh/ehmpath --env prep --key EHMPATHY_SEATURTLE_GITHUB_TOKEN"
        echo "   └─ then retry this command"
      } | tee /dev/stderr
      exit 1
    fi
    export GH_TOKEN
  fi
}

######################################################################
# NOTE: watch functions moved to git.release._.emit_transport_watch.sh
# The emit_transport_watch() function is sourced above and called from
# the main flow below.
######################################################################

######################################################################
# format elapsed time as human-readable
######################################################################
format_elapsed() {
  local seconds="$1"
  local mins=$(( seconds / 60 ))
  local secs=$(( seconds % 60 ))

  if [[ $mins -gt 0 ]]; then
    echo "${mins}m ${secs}s"
  else
    echo "${secs}s"
  fi
}

######################################################################
# show failed checks with links in watch context
# same as show_failed_checks but uses watch-level indentation
######################################################################
show_failed_checks_in_watch() {
  local status_json="$1"
  local in_progress_count="${2:-0}"
  local failed_json
  failed_json=$(get_failed_checks "$status_json")

  local count
  count=$(echo "$failed_json" | jq 'length')

  local i=0
  while IFS= read -r check; do
    local name url conclusion
    name=$(echo "$check" | jq -r '.name')
    url=$(echo "$check" | jq -r '.url')
    conclusion=$(echo "$check" | jq -r '.conclusion | ascii_downcase')

    i=$((i + 1))
    local is_last="false"
    # only mark as last if this is the last check AND no in-progress items follow
    if [[ $i -eq $count && "$in_progress_count" -eq 0 ]]; then
      is_last="true"
    fi

    # extract run_id from url
    local run_id
    run_id=$(echo "$url" | grep -oP 'runs/\K\d+' || true)

    # get step name and duration for message
    local message="$conclusion"
    if [[ -n "$run_id" ]]; then
      local step_name duration_secs
      step_name=$(get_failed_step_name "$run_id")
      duration_secs=$(get_run_duration "$run_id")

      if [[ -n "$duration_secs" && "$duration_secs" -gt 0 ]]; then
        local duration_str
        duration_str=$(format_duration "$duration_secs")
        message="failed after $duration_str"
      elif [[ -n "$step_name" ]]; then
        message="$step_name"
      fi
    fi

    print_watch_failed_check "$name" "$url" "$message" "$is_last"
  done < <(echo "$failed_json" | jq -c '.[]')

  # show in-progress count if any
  if [[ "$in_progress_count" -gt 0 ]]; then
    print_watch_progress_in_failure "$in_progress_count"
  fi
}

######################################################################
# show failed tag runs with links (status context)
# matches structure of show_failed_checks but for tag workflow runs
# uses status-level indentation and supports retry
######################################################################
show_failed_tag_runs_in_status() {
  local tag_name="$1"
  local retry="${2:-false}"
  local has_more="${3:-false}"

  # get tag runs
  local runs_json
  runs_json=$(get_tag_runs "$tag_name")

  # get failed runs
  local failed_runs
  failed_runs=$(echo "$runs_json" | jq -c '[.[] | select(.conclusion == "failure" or .conclusion == "cancelled")]')

  local failed_count
  failed_count=$(echo "$failed_runs" | jq 'length')

  if [[ "$failed_count" -eq 0 ]]; then
    return 0
  fi

  # print each failed run
  local i=0
  while IFS= read -r run; do
    local name url conclusion run_id
    name=$(echo "$run" | jq -r '.name')
    url=$(echo "$run" | jq -r '.url')
    conclusion=$(echo "$run" | jq -r '.conclusion | ascii_downcase')

    # extract run_id from url
    run_id=$(echo "$url" | grep -oP 'runs/\K\d+' || true)

    # get duration for message
    local message="$conclusion"
    if [[ -n "$run_id" ]]; then
      local duration_secs
      duration_secs=$(get_run_duration "$run_id")

      if [[ -n "$duration_secs" && "$duration_secs" -gt 0 ]]; then
        local duration_str
        duration_str=$(format_duration "$duration_secs")
        message="failed after $duration_str"
      fi
    fi

    i=$((i + 1))
    local is_last="false"
    # only mark as last if this is the last check AND no more items follow
    if [[ $i -eq $failed_count && "$has_more" != "true" ]]; then
      is_last="true"
    fi

    # print check with optional retry
    if [[ "$retry" == "true" && -n "$run_id" ]]; then
      # failloud: let rerun errors propagate (suppress success output, keep stderr)
      rerun_failed_workflows "$run_id" > /dev/null
      print_failed_check_with_retry "$name" "$url" "$message" "$is_last" "$run_id"
    else
      print_failed_check "$name" "$url" "$message" "$is_last"
    fi
  done < <(echo "$failed_runs" | jq -c '.[]')
}

######################################################################
# show failed tag runs with links (watch context)
# matches structure of show_failed_checks but for tag workflow runs
# and uses watch-level indentation
######################################################################
show_failed_tag_runs() {
  local runs_json="$1"
  local in_progress_count="${2:-0}"

  # get failed runs
  local failed_runs
  failed_runs=$(echo "$runs_json" | jq -c '[.[] | select(.conclusion == "failure" or .conclusion == "cancelled")]')

  local failed_count
  failed_count=$(echo "$failed_runs" | jq 'length')

  # print header
  print_watch_check_status "failed" "$failed_count"

  # print each failed run
  local i=0
  while IFS= read -r run; do
    local name url conclusion run_id
    name=$(echo "$run" | jq -r '.name')
    url=$(echo "$run" | jq -r '.url')
    conclusion=$(echo "$run" | jq -r '.conclusion | ascii_downcase')

    # extract run_id from url
    run_id=$(echo "$url" | grep -oP 'runs/\K\d+' || true)

    # get duration for message
    local message="$conclusion"
    if [[ -n "$run_id" ]]; then
      local duration_secs
      duration_secs=$(get_run_duration "$run_id")

      if [[ -n "$duration_secs" && "$duration_secs" -gt 0 ]]; then
        local duration_str
        duration_str=$(format_duration "$duration_secs")
        message="failed after $duration_str"
      fi
    fi

    i=$((i + 1))
    local is_last="false"
    # only mark as last if this is the last check AND no in-progress items follow
    if [[ $i -eq $failed_count && "$in_progress_count" -eq 0 ]]; then
      is_last="true"
    fi

    print_watch_failed_check "$name" "$url" "$message" "$is_last"
  done < <(echo "$failed_runs" | jq -c '.[]')

  # show in-progress count if any
  if [[ "$in_progress_count" -gt 0 ]]; then
    print_watch_progress_in_failure "$in_progress_count"
  fi
}

######################################################################
# show failed checks with links (and optional retry)
# matches extant alias _git_release_report_failed_checks pattern
# has_more: if true, never mark last check as "is_last" (more items follow)
######################################################################
show_failed_checks() {
  local status_json="$1"
  local retry="${2:-false}"
  local has_more="${3:-false}"
  local failed_json
  failed_json=$(get_failed_checks "$status_json")

  local count
  count=$(echo "$failed_json" | jq 'length')

  local i=0
  while IFS= read -r check; do
    local name url conclusion
    name=$(echo "$check" | jq -r '.name')
    url=$(echo "$check" | jq -r '.url')
    conclusion=$(echo "$check" | jq -r '.conclusion | ascii_downcase')

    i=$((i + 1))
    local is_last="false"
    # only mark as last if this is the last check AND no more items follow
    if [[ $i -eq $count && "$has_more" != "true" ]]; then
      is_last="true"
    fi

    # extract run_id from url
    local run_id
    run_id=$(echo "$url" | grep -oP 'runs/\K\d+' || true)

    # get step name and duration for message (matches extant alias)
    local message="$conclusion"
    if [[ -n "$run_id" ]]; then
      # get failed step name
      local step_name
      step_name=$(get_failed_step_name "$run_id")

      # get duration
      local duration_secs
      duration_secs=$(get_run_duration "$run_id")

      # format message: "failed after Xm Ys" or step name
      if [[ -n "$duration_secs" && "$duration_secs" -gt 0 ]]; then
        local duration_str
        duration_str=$(format_duration "$duration_secs")
        message="failed after $duration_str"
      elif [[ -n "$step_name" ]]; then
        message="$step_name"
      fi
    fi

    # print check with optional retry
    if [[ "$retry" == "true" && -n "$run_id" ]]; then
      # failloud: let rerun errors propagate (suppress success output, keep stderr)
      rerun_failed_workflows "$run_id" > /dev/null
      print_failed_check_with_retry "$name" "$url" "$message" "$is_last" "$run_id"
    else
      print_failed_check "$name" "$url" "$message" "$is_last"
    fi
  done < <(echo "$failed_json" | jq -c '.[]')
}

######################################################################
# main flow via decomposed operations
######################################################################

# infer goal from branch and flags
CURRENT_BRANCH=$(get_current_branch)
DEFAULT_BRANCH=$(get_default_branch)

GOAL=$(get_one_goal_from_input "$CURRENT_BRANCH" "$FROM" "$TO" "$DEFAULT_BRANCH") || exit 2
GOAL_FROM=$(echo "$GOAL" | grep -oP '^from=\K.*')
GOAL_INTO=$(echo "$GOAL" | grep -oP '^into=\K.*')

# convert MODE to FLAG_APPLY boolean
FLAG_APPLY="false"
[[ "$MODE" == "apply" ]] && FLAG_APPLY="true"

# determine branch to release from
RELEASE_BRANCH="$CURRENT_BRANCH"
if [[ "$FROM" == "main" ]]; then
  RELEASE_BRANCH="$DEFAULT_BRANCH"
elif [[ -n "$FROM" && "$FROM" != "feat" ]]; then
  RELEASE_BRANCH="$FROM"
fi

# the release grant from an approval: on the feature-pr path, a human's
# approval of the pr head grants the local level of the meter, as a stamp
# would, and spends no use (F4). read once, for the gate and the plan preview
APPROVAL_PR_NUMBER=""
APPROVAL_GATE_ARGS=()
if is_approval_read_due mode="$MODE" from="$GOAL_FROM" watch="$WATCH" retry="$RETRY"; then
  # a failed read, of the pr or of its reviews, is a malfunction on apply: it
  # halts before any spend or arm, and the retry is the cure, so a blip never
  # reads as a stamp refusal. a plan stays soft: it previews the stamp rules,
  # since a plan never ships, and it never drops its stdout
  APPROVAL_FAULT_CAUSE=""
  APPROVAL_FAULT_TEXT=""
  pr_fault_file=$(mktemp)
  if ! APPROVAL_PR_NUMBER=$(get_pr_for_branch "$RELEASE_BRANCH" 2>"$pr_fault_file"); then
    APPROVAL_PR_NUMBER=""
    APPROVAL_FAULT_CAUSE="the pr of branch '$RELEASE_BRANCH' could not be read"
    APPROVAL_FAULT_TEXT=$(cat "$pr_fault_file")
    # a plan names the fault in its preview, as a fault of the reviews read does
    RELEASE_APPROVAL_CAUSE="$APPROVAL_FAULT_CAUSE"
  fi
  rm -f "$pr_fault_file"
  if [[ -n "$APPROVAL_PR_NUMBER" ]] && ! set_release_approval_from_pr pr_number="$APPROVAL_PR_NUMBER"; then
    APPROVAL_FAULT_CAUSE="$RELEASE_APPROVAL_CAUSE"
    APPROVAL_FAULT_TEXT="$RELEASE_APPROVAL_READ_FAULT"
  fi
  if [[ -n "$APPROVAL_FAULT_CAUSE" && "$MODE" == "apply" ]]; then
    # note: emit_both, never `tee /dev/stderr` — a non-tty spawn may not open it
    APPROVAL_READ_MSG="$(
      print_turtle_header "bummer dude..."
      print_tree_start "git.release --mode apply"
      print_tree_malfunction "$APPROVAL_FAULT_CAUSE"
      echo "      ├─ cause: $(as_one_line_cause text="$APPROVAL_FAULT_TEXT")"
      echo "      └─ no use was spent, no pr was armed"
      print_coconut_hint "the read may be transient; run the same command again" "rhx git.release --into $GOAL_INTO --mode apply"
    )"
    emit_both "$APPROVAL_READ_MSG"
    exit 1
  fi
fi
if [[ -n "$RELEASE_APPROVED_BY" ]]; then
  APPROVAL_GATE_ARGS+=(--approved-by "$RELEASE_APPROVED_BY")
fi
if [[ -n "$RELEASE_APPROVAL_CAUSE" ]]; then
  APPROVAL_GATE_ARGS+=(--approval-cause "$RELEASE_APPROVAL_CAUSE")
fi

# the release stamp: apply checks it first (global ∧ org ∧ local, read only),
# so a stampless crew meets the stamp refusal before any other. --watch and
# --retry read no meter
if [[ "$MODE" == "apply" ]]; then
  bash "$SKILL_DIR/git.release._.guard_release_meter.sh" --mode check ${APPROVAL_GATE_ARGS[@]+"${APPROVAL_GATE_ARGS[@]}"} || exit $?
fi

# a bare plan previews the same check, read only: it never refuses, it names
# what apply would meet, so a stampless crew learns before its first apply
RELEASE_PLAN_PREVIEW_STATUS=0
RELEASE_PLAN_PREVIEW_REASON=""
if [[ "$MODE" == "plan" && "$WATCH" != "true" && "$RETRY" != "true" ]]; then
  RELEASE_PLAN_PREVIEW_REASON=$(bash "$SKILL_DIR/git.release._.guard_release_meter.sh" --mode preview ${APPROVAL_GATE_ARGS[@]+"${APPROVAL_GATE_ARGS[@]}"} 2>/dev/null) \
    || RELEASE_PLAN_PREVIEW_STATUS=$?
fi

# .note = the spend lives in arm_release_merge (git.release.operations.sh):
#         the arm is the act that ships, so a refusal before it (no pr,
#         unpushed, behind, dirty, red checks) spends naught, an --into prod
#         apply that arms two prs spends once, and a failed arm refunds

######################################################################
# .what = announce the spent use once the release render is done
# .why  = the stamp is gone even when ci goes red or the watch times out,
#         so the human must see it on every exit path after the arm
######################################################################
print_release_spend_footer() {
  if [[ "$RELEASE_USE_SPENT" != "true" || "$RELEASE_USES_LEFT" == "infinite" || "$RELEASE_USES_LEFT" == "approval" ]]; then
    return 0
  fi
  echo ""
  echo "🐚 release stamp"
  echo "   ├─ release stamp spent: $RELEASE_USES_LEFT left (a red ci or a timeout does not refund it)"
  echo "   └─ --watch and --retry spend none; a red hop needs no new grant to rerun"
}

######################################################################
# .what = name whose approval granted the release, once the render is done
# .why  = the crew and the sponsor see which grant shipped it, and that no
#         stamp was spent (vision s1)
######################################################################
print_release_grant_footer() {
  if [[ "$RELEASE_USE_SPENT" != "true" || "$RELEASE_USES_LEFT" != "approval" ]]; then
    return 0
  fi
  echo ""
  echo "🐚 release grant"
  echo "   ├─ granted by @$RELEASE_APPROVED_BY's approval of pr #$APPROVAL_PR_NUMBER at $(as_short_sha sha="$RELEASE_APPROVED_HEAD")"
  echo "   └─ no release stamp spent"
}

######################################################################
# .what = after a plan, name what apply would meet at the release gate
# .why  = plan shows "use --apply" either way; a crew with no stamp would
#         learn of it only on the apply. the preview names it one step early
######################################################################
print_release_plan_preview() {
  if [[ "$RELEASE_PLAN_PREVIEW_STATUS" -eq 0 ]]; then
    return 0
  fi
  # the gate names each blocked level; damage renders its own refusal, so
  # the preview says only that a meter file is damaged
  local reason="$RELEASE_PLAN_PREVIEW_REASON"
  [[ "$RELEASE_PLAN_PREVIEW_STATUS" -ne 2 ]] && reason="a release meter file is damaged"
  # the local level blocks and an approval would grant it: name why none counts
  if [[ -n "$RELEASE_APPROVAL_CAUSE" ]] && is_release_refusal_of_local_level reason="$reason"; then
    reason="$reason; $RELEASE_APPROVAL_CAUSE"
  fi
  # one coconut, no extra tree: the refusal reason is the hint's lead line
  echo ""
  echo "🥥 did you know?"
  echo "   ├─ apply would refuse: $reason; see each level, and what blocks"
  echo "   └─ rhx git.release.uses get"
}

print_release_footers() {
  print_release_spend_footer
  print_release_grant_footer
  print_release_plan_preview
}
trap 'print_release_footers' EXIT

# refuse a ship with no branch pr: there is naught to merge, so the refusal
# lands before the arm and spends no release use
PR_NUMBER_PREFLIGHT="$APPROVAL_PR_NUMBER"
if is_apply_from_feature mode="$MODE" from="$GOAL_FROM"; then
  if [[ -z "$PR_NUMBER_PREFLIGHT" ]]; then
    PR_NUMBER_PREFLIGHT=$(get_pr_for_branch "$RELEASE_BRANCH")
  fi
  if [[ -z "$PR_NUMBER_PREFLIGHT" ]]; then
    emit_no_pr_refusal "$RELEASE_BRANCH" "$(get_unpushed_count || true)"
    exit 2
  fi
fi

# refuse a ship that would leave local commits behind: the pr holds only what
# was pushed, so an apply now would release the branch without them (F14).
# checked before the gate, so a refusal spends no release use
if is_apply_of_own_branch mode="$MODE" from="$GOAL_FROM" release="$RELEASE_BRANCH" current="$CURRENT_BRANCH"; then
  # a count it cannot read must never pass as zero: refuse as a malfunction,
  # save where origin answers that the branch is gone (a merged pr, pruned)
  UNPUSHED_COUNT=0
  if ! UNPUSHED_COUNT=$(get_unpushed_count); then
    if ! is_remote_branch_deleted branch="$RELEASE_BRANCH"; then
      emit_unpushed_unreadable_refusal branch="$RELEASE_BRANCH"
      exit 1
    fi
    UNPUSHED_COUNT=0
  fi
  if [[ "$UNPUSHED_COUNT" -gt 0 ]]; then
    emit_unpushed_refusal branch="$RELEASE_BRANCH" count="$UNPUSHED_COUNT"
    exit 2
  fi
fi

# track if we print turtle header (only print once)
TURTLE_PRINTED="false"

######################################################################
# transport 1: feature branch PR (if from=feat or from=<branch-name>)
# note: runs if GOAL_FROM is not "main" (i.e., "feat" or explicit branch)
######################################################################
if [[ "$GOAL_FROM" != "main" ]]; then
  # find pr for branch (apply already found it before the gate)
  pr_number="$PR_NUMBER_PREFLIGHT"
  if [[ -z "$pr_number" ]]; then
    pr_number=$(get_pr_for_branch "$RELEASE_BRANCH")
  fi

  if [[ -z "$pr_number" ]]; then
    # no pr found - constraint error
    emit_no_pr_refusal "$RELEASE_BRANCH" "$(get_unpushed_count || true)"
    exit 2
  fi

  # get pr status for display
  status_json=$(get_pr_status "$pr_number")

  # print turtle header
  if [[ "$TURTLE_PRINTED" == "false" ]]; then
    # build --from clause if explicit branch specified
    from_clause=""
    if [[ "$GOAL_FROM" != "feat" && "$GOAL_FROM" != "main" ]]; then
      from_clause="--from $GOAL_FROM "
    fi

    retry_flag=""
    if [[ "$RETRY" == "true" ]]; then retry_flag=" --retry"; fi
    if [[ "$MODE" == "apply" ]]; then
      print_turtle_header "cowabunga!"
      echo "🐚 git.release ${from_clause}--into $GOAL_INTO --mode apply --watch${retry_flag}"
    elif [[ "$WATCH" == "true" ]]; then
      print_turtle_header "heres the wave..."
      echo "🐚 git.release ${from_clause}--into $GOAL_INTO --watch${retry_flag}"
    else
      print_turtle_header "heres the wave..."
      echo "🐚 git.release ${from_clause}--into $GOAL_INTO --mode plan${retry_flag}"
    fi
    echo ""
    TURTLE_PRINTED="true"
  fi

  # emit status via decomposed operation
  # note: use `|| status_result=$?` pattern to capture non-zero returns under set -e
  status_result=0
  emit_transport_status "pr" "$pr_number" "$FLAG_APPLY" "$RETRY" "$WATCH" "$status_json" || status_result=$?

  # check for malfunction (exit 1) - propagate failloud
  if [[ $status_result -eq 1 ]]; then
    exit 1
  fi

  # if status returned constraint (exit 2), decide next action
  # - if retry was requested without watch/apply: exit 0 (user monitors separately)
  # - if retry was requested with watch/apply: continue to watch
  # - if no retry: exit 2
  if [[ $status_result -eq 2 ]]; then
    if [[ "$RETRY" == "true" ]]; then
      if [[ "$WATCH" != "true" && "$FLAG_APPLY" != "true" ]]; then
        # retry-only: exit 0 (user monitors via separate --watch)
        exit 0
      fi
      # retry + watch/apply: continue to watch below
    else
      # no retry: constraint error
      exit 2
    fi
  fi

  # if status returned already-merged (exit 3), skip watch
  # the PR was already merged before we started, no watch needed
  skip_watch="false"
  if [[ $status_result -eq 3 ]]; then
    skip_watch="true"
  fi

  # watch if requested (watch/apply after retry is valid per blueprint)
  if [[ "$WATCH" == "true" || "$FLAG_APPLY" == "true" ]] && [[ "$skip_watch" != "true" ]]; then
    # note: use `|| watch_result=$?` pattern to capture non-zero returns under set -e
    watch_result=0
    emit_transport_watch "pr" "$pr_number" || watch_result=$?

    if [[ $watch_result -ne 0 ]]; then
      exit $watch_result
    fi

    # note: emit_transport_watch returns 0 when:
    # - PR is merged (success) → continue to next transport
    # - checks pass without automerge (success) → exit 0, hint already shown
  fi

  # if not bound for prod, done here
  if [[ "$GOAL_INTO" != "prod" ]]; then
    # show hint to release to prod (only if apply mode was used)
    if [[ "$MODE" == "apply" ]]; then
      echo ""
      echo -e "\033[2m🐚 continue?: rhx git.release --into prod --mode apply\033[0m"
      # an approval grants the next apply too; a counted stamp spends another use
      if [[ "$RELEASE_USE_SPENT" == "true" && "$RELEASE_USES_LEFT" == "approval" ]]; then
        echo -e "\033[2m   └─ the same approval grants it; no release use spent\033[0m"
      fi
      if [[ "$RELEASE_USE_SPENT" == "true" && "$RELEASE_USES_LEFT" != "infinite" && "$RELEASE_USES_LEFT" != "approval" ]]; then
        echo -e "\033[2m   └─ it spends another release use; $RELEASE_USES_LEFT left\033[0m"
      fi
    fi
    exit 0
  fi

  # check if PR is merged before we continue to release branch
  # (watch returns 0 even when checks pass without automerge - in that case, exit 0)
  merged_status=$(get_pr_status "$pr_number")
  if [[ $(is_pr_merged "$merged_status") != "true" ]]; then
    # not merged - watch showed hint, we're done
    exit 0
  fi

  # await release PR after feature PR merge
  # note: always await even if skip_watch=true - release-please creates PR AFTER the merge
  # get merge commit from feature PR for freshness check
  feat_merge_commit=$(_gh_with_retry gh pr view "$pr_number" --json mergeCommit --jq '.mergeCommit.oid')

  # await fresh release PR with commit-based freshness
  await_result=0
  and_then_await \
    artifact_type="release-pr" \
    artifact_display="release pr" \
    prior_merge_commit="$feat_merge_commit" || await_result=$?

  if [[ $await_result -ne 0 ]]; then
    exit $await_result
  fi
fi

######################################################################
# transport 2: release branch PR (if into=prod)
######################################################################
if [[ "$GOAL_INTO" == "prod" ]]; then
  # get release pr: use AWAIT_RESULT if we came from feature branch, else lookup
  if [[ -n "$AWAIT_RESULT" ]]; then
    # came from feature branch, use awaited result
    release_pr=$(echo "$AWAIT_RESULT" | jq -r '.number')
  else
    # direct entry via --from main, lookup release pr
    release_pr=$(get_release_pr) || exit 1
  fi

  if [[ -z "$release_pr" ]]; then
    # no release pr found - check for latest tag
    latest_tag=$(get_latest_tag)

    if [[ -z "$latest_tag" ]]; then
      # no release PR and no tags
      if [[ "$TURTLE_PRINTED" == "false" ]]; then
        print_turtle_header "crickets..."
        echo "🐚 git.release --into $GOAL_INTO"
        echo ""
        TURTLE_PRINTED="true"
      fi
      echo "🫧 no release pr or tags found"
      exit 0
    fi

    # tag exists - check its workflows
    if [[ "$TURTLE_PRINTED" == "false" ]]; then
      retry_flag=""
      if [[ "$RETRY" == "true" ]]; then retry_flag=" --retry"; fi
      if [[ "$MODE" == "apply" ]]; then
        print_turtle_header "radical!"
        echo "🐚 git.release --into $GOAL_INTO --mode apply --watch${retry_flag}"
      elif [[ "$WATCH" == "true" ]]; then
        print_turtle_header "heres the wave..."
        echo "🐚 git.release --into $GOAL_INTO --watch${retry_flag}"
      else
        print_turtle_header "heres the wave..."
        echo "🐚 git.release --into $GOAL_INTO --mode plan${retry_flag}"
      fi
      echo ""
      TURTLE_PRINTED="true"
    fi

    echo "🫧 no open release pr"
    # get the most recent merged release PR info
    merged_info=$(get_latest_merged_release_pr_info)
    if [[ -n "$merged_info" ]]; then
      merged_title=$(echo "$merged_info" | grep -oP '^title=\K.*')
      echo "   └─ latest: $merged_title"
    else
      echo "   └─ latest: not found in last 21 prs"
    fi
    echo ""

    # emit tag transport status (can detect failed workflows and return 2)
    # note: use `|| tag_status_result=$?` pattern to capture non-zero returns under set -e
    tag_status_result=0
    emit_transport_status "tag" "$latest_tag" "$FLAG_APPLY" "$RETRY" "$WATCH" || tag_status_result=$?

    # check for malfunction (exit 1) - propagate failloud
    if [[ $tag_status_result -eq 1 ]]; then
      exit 1
    fi

    # if status returned constraint (exit 2), decide next action
    if [[ $tag_status_result -eq 2 ]]; then
      # plan mode (no watch, no apply): exit 0 (report status only)
      # tag workflow failures are informational when not in active watch/apply mode
      if [[ "$WATCH" != "true" && "$FLAG_APPLY" != "true" ]]; then
        exit 0
      fi
      # watch/apply mode: exit 2 if no retry, else continue to watch
      if [[ "$RETRY" != "true" ]]; then
        exit 2
      fi
      # retry + watch/apply: continue to watch below
    fi

    # watch if requested (watch/apply after retry is valid per blueprint)
    if [[ "$WATCH" == "true" || "$FLAG_APPLY" == "true" ]]; then
      # note: use `|| watch_result=$?` pattern to capture non-zero returns under set -e
      watch_result=0
      emit_transport_watch "tag" "$latest_tag" || watch_result=$?

      if [[ $watch_result -ne 0 ]]; then
        exit $watch_result
      fi
    fi

    exit 0
  fi

  # get release pr status
  release_status_json=$(get_pr_status "$release_pr")

  # print turtle header if not yet printed
  if [[ "$TURTLE_PRINTED" == "false" ]]; then
    retry_flag=""
    if [[ "$RETRY" == "true" ]]; then retry_flag=" --retry"; fi
    if [[ "$MODE" == "apply" ]]; then
      print_turtle_header "radical!"
      echo "🐚 git.release --into $GOAL_INTO --mode apply --watch${retry_flag}"
    elif [[ "$WATCH" == "true" ]]; then
      print_turtle_header "heres the wave..."
      echo "🐚 git.release --into $GOAL_INTO --watch${retry_flag}"
    else
      print_turtle_header "heres the wave..."
      echo "🐚 git.release --into $GOAL_INTO --mode plan${retry_flag}"
    fi
    echo ""
    TURTLE_PRINTED="true"
  fi

  # emit status via decomposed operation
  # note: use `|| status_result=$?` pattern to capture non-zero returns under set -e
  status_result=0
  emit_transport_status "pr" "$release_pr" "$FLAG_APPLY" "$RETRY" "$WATCH" "$release_status_json" || status_result=$?

  # check for malfunction (exit 1) - propagate failloud
  if [[ $status_result -eq 1 ]]; then
    exit 1
  fi

  # if status returned constraint (exit 2), decide next action
  if [[ $status_result -eq 2 ]]; then
    if [[ "$RETRY" == "true" ]]; then
      if [[ "$WATCH" != "true" && "$FLAG_APPLY" != "true" ]]; then
        # retry-only: exit 0 (user monitors via separate --watch)
        exit 0
      fi
      # retry + watch/apply: continue to watch below
    else
      # no retry: constraint error
      exit 2
    fi
  fi

  # if status returned already-merged (exit 3), skip watch
  # the PR was already merged before we started, no watch needed
  skip_watch="false"
  if [[ $status_result -eq 3 ]]; then
    skip_watch="true"
  fi

  # watch if requested (watch/apply after retry is valid per blueprint)
  if [[ "$WATCH" == "true" || "$FLAG_APPLY" == "true" ]] && [[ "$skip_watch" != "true" ]]; then
    # note: use `|| watch_result=$?` pattern to capture non-zero returns under set -e
    watch_result=0
    emit_transport_watch "pr" "$release_pr" || watch_result=$?

    if [[ $watch_result -ne 0 ]]; then
      exit $watch_result
    fi

    # note: emit_transport_watch returns 0 when:
    # - PR is merged (success) → continue to tag transport
    # - checks pass without automerge (success) → exit 0, hint already shown
  fi

  # check if release PR is merged before we continue to tag transport
  # (watch returns 0 even when checks pass without automerge - in that case, exit 0)
  release_merged_status=$(get_pr_status "$release_pr")
  if [[ $(is_pr_merged "$release_merged_status") != "true" ]]; then
    # not merged - watch showed hint, we're done
    exit 0
  fi

  ####################################################################
  # transport 3: release tag workflows
  ####################################################################
  # extract expected tag from release PR title
  release_title=$(get_pr_title "$release_merged_status")
  expected_tag=$(extract_tag_from_release_title "$release_title")

  if [[ -z "$expected_tag" ]]; then
    # fallback to latest tag if we can't extract from title
    expected_tag=$(get_latest_tag)
  fi

  if [[ -z "$expected_tag" ]]; then
    echo "🫧 no tag found after merge"
    echo "   └─ wait for tag push or check manually"
    exit 0
  fi

  # await tag after release PR merge
  # note: always await even if skip_watch=true - the tag is created AFTER the merge
  # get merge commit from release PR for freshness check
  release_merge_commit=$(_gh_with_retry gh pr view "$release_pr" --json mergeCommit --jq '.mergeCommit.oid')

  # await fresh tag with commit-based freshness
  await_result=0
  and_then_await \
    artifact_type="tag" \
    artifact_display="tag $expected_tag" \
    prior_merge_commit="$release_merge_commit" \
    expected_tag="$expected_tag" || await_result=$?

  if [[ $await_result -ne 0 ]]; then
    exit $await_result
  fi

  # emit tag transport status
  # note: use `|| tag_status_result=$?` pattern to capture non-zero returns under set -e
  tag_status_result=0
  emit_transport_status "tag" "$expected_tag" "$FLAG_APPLY" "$RETRY" "$WATCH" || tag_status_result=$?

  # check for malfunction (exit 1) - propagate failloud
  if [[ $tag_status_result -eq 1 ]]; then
    exit 1
  fi

  # if status returned constraint (exit 2), decide next action
  if [[ $tag_status_result -eq 2 ]]; then
    # plan mode (no watch, no apply): exit 0 (report status only)
    # tag workflow failures are informational when not in active watch/apply mode
    if [[ "$WATCH" != "true" && "$FLAG_APPLY" != "true" ]]; then
      exit 0
    fi
    # watch/apply mode: exit 2 if no retry, else continue to watch
    if [[ "$RETRY" != "true" ]]; then
      exit 2
    fi
    # retry + watch/apply: continue to watch below
  fi

  # watch tag workflows if requested (watch/apply after retry is valid per blueprint)
  if [[ "$WATCH" == "true" || "$FLAG_APPLY" == "true" ]]; then
    # note: use `|| tag_watch_result=$?` pattern to capture non-zero returns under set -e
    tag_watch_result=0
    emit_transport_watch "tag" "$expected_tag" || tag_watch_result=$?

    if [[ $tag_watch_result -ne 0 ]]; then
      exit $tag_watch_result
    fi
  fi
fi

exit 0
