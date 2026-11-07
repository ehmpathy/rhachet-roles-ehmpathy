#!/usr/bin/env bash
######################################################################
# .what = shared domain operations for git.release skill
#
# .why  = single source of truth for gh operations with retry logic
#         avoids duplication between --to main and --to prod flows
#
# usage:
#   source "$SKILL_DIR/git.release.operations.sh"
#   PR_NUMBER=$(get_pr_for_branch "$branch")
#   STATUS=$(get_pr_status "$pr_number") || { echo "$STATUS"; exit 1; }
######################################################################

# source the one rule of what waits on an answer, shared with git.pull.comment get
# .note = located from this file's own path, so no caller's SKILL_DIR is read or set
# shellcheck source=../git.pull.comment/git.pull.comment.rows.sh
source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/../git.pull.comment/git.pull.comment.rows.sh"

######################################################################
# _gh_with_retry
# retry gh commands on transient network errors (3x, 5s delay)
# reimplements extant alias logic from ~/.bash_aliases
#
# usage: _gh_with_retry gh pr list ...
# returns: gh stdout alone, exits on failure after 3 retries
# .note = stdout and stderr are read apart: gh prints hints on stderr even on
#         success, and a hint glued into the json makes every parse read empty
######################################################################
_gh_with_retry() {
  local max_retries=3
  local delay=5
  local attempt=1
  local output
  local errtext
  local errfile
  local exit_code

  errfile=$(mktemp)
  while [[ $attempt -le $max_retries ]]; do
    # capture stdout and stderr apart, and the exit code; avoid set -e exit on failure
    output=$("$@" 2>"$errfile") && exit_code=0 || exit_code=$?
    errtext=$(cat "$errfile")

    if [[ $exit_code -eq 0 ]]; then
      rm -f "$errfile"
      echo "$output"
      return 0
    fi

    # check for transient errors (rate limit, network)
    if printf '%s\n%s\n' "$errtext" "$output" | grep -qiE "(rate limit|timeout|connection|network|temporary)"; then
      if [[ $attempt -lt $max_retries ]]; then
        sleep "$delay"
        ((attempt++))
        continue
      fi
    fi

    # non-transient error or retries exhausted - failloud to stderr
    rm -f "$errfile"
    if [[ -n "$errtext" || -n "$output" ]]; then
      printf '%s\n' "$errtext" "$output" | grep -v '^$' >&2 || true
    else
      echo "gh command failed with exit code $exit_code" >&2
    fi
    return $exit_code
  done

  rm -f "$errfile"
  echo "$errtext" >&2
  return 1
}

######################################################################
# get_pr_for_branch
# find PR number for a branch (open first, then merged as fallback)
#
# usage: get_pr_for_branch "turtle/feature-x"
# returns: PR number or empty if not found
######################################################################
get_pr_for_branch() {
  local branch="$1"
  local result
  local query_exit=0

  # a failed query must not read as "no pr found". an absent pr returns an
  # empty string; a failed query (e.g. no gh credential) fails loud.
  # .note = errors go to stderr only: stdout is this function's return value
  result=$(_gh_with_retry gh pr list --head "$branch" --state open --json number --jq '.[0].number // empty') || query_exit=$?
  if [[ $query_exit -ne 0 ]]; then
    echo "error: could not query github for open prs on '$branch'" >&2
    echo "   └─ this is NOT the same as 'no pr found'" >&2
    return "$query_exit"
  fi

  # fallback to merged PRs
  if [[ -z "$result" ]]; then
    result=$(_gh_with_retry gh pr list --head "$branch" --state merged --json number --jq '.[0].number // empty') || query_exit=$?
    if [[ $query_exit -ne 0 ]]; then
      echo "error: could not query github for merged prs on '$branch'" >&2
      echo "   └─ this is NOT the same as 'no pr found'" >&2
      return "$query_exit"
    fi
  fi

  echo "$result"
}

######################################################################
# get_release_pr
# find release PR (semantic-release format: "chore(release): vX.Y.Z")
# searches open first, then merged as fallback (similar to get_pr_for_branch)
#
# usage: release_pr=$(get_release_pr) || { echo "$release_pr"; exit 1; }
# returns: PR number or empty if not found
# exits: 1 if multiple release PRs found (ambiguous)
#        1 if a query fails, as a MalfunctionError; a failed query is never 'not found'.
#          the refusal is the value and rides stderr, so the caller echoes it
######################################################################
get_release_pr() {
  local result
  local query_exit=0

  # check open PRs first; a failed query is NOT 'no release pr' (the cause is on stderr)
  result=$(_gh_with_retry gh pr list --state open --json number,title --jq '.[] | select(.title | startswith("chore(release):")) | .number') || query_exit=$?
  if [[ $query_exit -ne 0 ]]; then
    emit_release_pr_query_refusal which=open
    return 1
  fi

  # fail fast if ambiguous (multiple open release PRs)
  local count
  # note: grep -c outputs count AND exits 1 when count is 0; use || true to avoid set -e exit
  count=$(echo "$result" | grep -c . 2>/dev/null) || true
  if [[ $count -gt 1 ]]; then
    emit_both "error: multiple release PRs found ($count), expected at most one"
    return 1
  fi

  # fallback to merged PRs (most recent)
  if [[ -z "$result" ]]; then
    result=$(_gh_with_retry gh pr list --state merged --limit 1 --json number,title --jq '.[] | select(.title | startswith("chore(release):")) | .number') || query_exit=$?
    if [[ $query_exit -ne 0 ]]; then
      emit_release_pr_query_refusal which=merged
      return 1
    fi
  fi

  echo "$result"
}

######################################################################
# emit_release_pr_query_refusal
# .what = the refusal for a release-pr query that failed
# .why  = a failed query is never 'no release pr found'; on both streams,
#         as its peer emit_status_unreadable_refusal
#
# usage: emit_release_pr_query_refusal which=open|merged
######################################################################
emit_release_pr_query_refusal() {
  local which="${1#which=}"
  emit_both "$(
    print_turtle_header "bummer dude..."
    echo "🐚 git.release"
    echo "   └─ 💥 MalfunctionError: could not query github for $which release prs"
    echo "      ├─ this is not 'no release pr found'"
    echo "      └─ gh's reason is on stderr"
  )"
}

######################################################################
# extract_tag_from_release_title
# extract version tag from release PR title
#
# usage: extract_tag_from_release_title "chore(release): v1.2.3 🎉"
# returns: "v1.2.3"
######################################################################
extract_tag_from_release_title() {
  local title="$1"
  # extract vX.Y.Z from "chore(release): vX.Y.Z ..." or "chore(release): vX.Y.Z"
  echo "$title" | sed -n 's/.*chore(release): \(v[0-9]*\.[0-9]*\.[0-9]*\).*/\1/p'
}

######################################################################
# get_latest_merged_release_pr_info
# get the title of the most recent merged release PR
#
# usage: get_latest_merged_release_pr_info
# returns: "title=<title>" or empty if not found
######################################################################
get_latest_merged_release_pr_info() {
  local result

  # get recent merged PRs and find the first release PR
  # note: limit 21 to find release PR even if other PRs merged after it
  result=$(_gh_with_retry gh pr list --state merged --limit 21 --json title --jq '[.[] | select(.title | startswith("chore(release):"))] | first | "title=\(.title)"')

  # jq returns "title=null" if no match found
  if [[ "$result" == *"title=null"* ]]; then
    echo ""
    return
  fi

  echo "$result"
}

######################################################################
# get_pr_status
# get PR status details (checks, automerge, merge state, title)
#
# usage: status_json=$(get_pr_status "42") || { echo "$status_json"; return 1; }
# returns: JSON with statusCheckRollup, autoMergeRequest, mergeStateStatus, state, title
#          on an unread status: exit 1, the refusal as its value and on stderr
# .note = an unread status is never zero checks: a value that is not a json
#         object with statusCheckRollup fails loud, so it can never read green
######################################################################
get_pr_status() {
  local pr_number="$1"
  local result
  local gh_exit=0

  result=$(_gh_with_retry gh pr view "$pr_number" --json statusCheckRollup,autoMergeRequest,mergeStateStatus,state,title) || gh_exit=$?

  # guard: only a json object with statusCheckRollup is a pr status
  if [[ "$gh_exit" -eq 0 ]] && is_pr_status_json "$result"; then
    echo "$result"
    return 0
  fi

  # unread status: fail loud, never a green read
  emit_status_unreadable_refusal \
    subject="pr #$pr_number" \
    by_hand="gh pr view $pr_number --json statusCheckRollup" \
    gh_exit="$gh_exit" \
    value="$result"
  return 1
}

######################################################################
# is_pr_status_json
# .what = is this value exactly one json object whose statusCheckRollup is an
#         array of objects, and whose pr status is a string?
# .why  = the one test that parts a pr status from a garbled value; it checks
#         the shape every reader uses, so a null rollup can never read as zero
#         checks, and so green. each element must be an object, since
#         check_verdict errors on aught else, and an errored count reads as zero
# .note = `-s` slurps the stream into an array, so the gate decides its own
#         edge cases: no value (a bare `jq -e` would run no filter and exit 0,
#         see git.commit.operations.sh) and a second value behind the status
######################################################################
is_pr_status_json() {
  local value="$1"
  printf '%s' "$value" | jq -e -s 'length == 1 and (.[0] | type == "object" and (.statusCheckRollup | type == "array") and all(.statusCheckRollup[]; type == "object") and (.state | type == "string"))' 1>/dev/null 2>/dev/null
}

######################################################################
# is_tag_runs_json
# .what = is this value exactly one json array of objects (the runs of a tag)?
# .why  = the one test that parts a tag's runs from a garbled value;
#         slurped, as is_pr_status_json, so no value and two values refuse.
#         each run must be an object, the one shape the run readers cannot error on
######################################################################
is_tag_runs_json() {
  local value="$1"
  printf '%s' "$value" | jq -e -s 'length == 1 and (.[0] | type == "array" and all(.[]; type == "object"))' 1>/dev/null 2>/dev/null
}

######################################################################
# emit_status_unreadable_refusal
# .what = the refusal for a transport status that could not be read
# .why  = says plainly this is NOT a green read, shows what gh printed,
#         and names the next move; on both streams, as its twin
#         emit_unpushed_refusal
#
# usage: emit_status_unreadable_refusal subject="pr #42" \
#          by_hand="gh pr view 42 --json statusCheckRollup" gh_exit="0" value="..."
######################################################################
emit_status_unreadable_refusal() {
  local subject="" by_hand="" gh_exit="" value=""
  local arg
  for arg in "$@"; do
    case "$arg" in
      subject=*) subject="${arg#subject=}" ;;
      by_hand=*) by_hand="${arg#by_hand=}" ;;
      gh_exit=*) gh_exit="${arg#gh_exit=}" ;;
      value=*) value="${arg#value=}" ;;
    esac
  done
  local excerpt
  excerpt=$(as_value_excerpt "$value")

  # an empty value from a failed gh is no answer; gh's reason went to stderr, so
  # the leaf says where to look rather than claim gh printed a value
  local printed_label="gh printed"
  local printed="${excerpt:-(naught)}"
  local printed_note=""
  if [[ -z "$excerpt" && "$gh_exit" != "0" ]]; then
    printed_label="gh stdout"
    printed="empty"
    printed_note="gh's reason is on stderr"
  fi
  # whitespace alone would render as an invisible tail; name it instead
  if [[ -n "$excerpt" && -z "${excerpt//[[:space:]]/}" ]]; then
    printed="whitespace only, no value"
  fi

  emit_both "$(
    print_turtle_header "bummer dude..."
    echo "🐚 git.release"
    echo "   └─ 💥 MalfunctionError: could not read the status of $subject"
    echo "      ├─ this is not a green read: no check was counted"
    echo "      ├─ gh exit: $gh_exit"
    echo "      └─ $printed_label: $printed"
    [[ -n "$printed_note" ]] && echo "         └─ $printed_note"
    echo ""
    echo "🥥 did you know?"
    echo "   ├─ rerun first: a gh blip may pass"
    echo "   ├─ read the checks by hand: $by_hand"
    echo "   └─ if it recurs, report your gh build: gh --version"
    echo "      └─ gh may have changed what it prints"
  )"
}

######################################################################
# CHECK_VERDICT_JQ_DEF
# .what = the one verdict of a pr check: passed, benign, failed, or progress
# .why  = the green set is closed: SUCCESS passes; NEUTRAL and SKIPPED are
#         benign and uncounted; any other conclusion is red, so a conclusion
#         gh adds later (or STARTUP_FAILURE, ACTION_REQUIRED, STALE) can never
#         pass by omission. a completed check with no conclusion is red too
# .note = read by parse_check_counts and get_failed_checks, so the count and
#         the list of red checks can never disagree
# .note = a commit status (StatusContext) carries no conclusion, only a
#         `state`: SUCCESS, FAILURE, ERROR, PENDING, or EXPECTED. it is read
#         as its conclusion, and PENDING or EXPECTED is progress; a check run
#         never concludes PENDING or EXPECTED, so the two kinds never collide
######################################################################
CHECK_VERDICT_JQ_DEF='def check_verdict:
  (.conclusion // .state // "") as $conclusion
  | if $conclusion == "SUCCESS" then "passed"
    elif $conclusion == "NEUTRAL" or $conclusion == "SKIPPED" then "benign"
    elif $conclusion == "PENDING" or $conclusion == "EXPECTED" then "progress"
    elif $conclusion != "" then "failed"
    elif .status == "COMPLETED" then "failed"
    else "progress"
    end;'

######################################################################
# RUN_VERDICT_JQ_DEF
# .what = the one verdict of a tag workflow run: passed, benign, failed, or progress
# .why  = the twin of CHECK_VERDICT_JQ_DEF for `gh run list`, whose conclusions
#         are lowercase: success passes; neutral and skipped are benign; any
#         other conclusion (timed_out, startup_failure, action_required, …) is red
# .note = an inflight run has an empty conclusion and a status not completed
######################################################################
RUN_VERDICT_JQ_DEF='def run_verdict:
  (.conclusion // "") as $conclusion
  | if $conclusion == "success" then "passed"
    elif $conclusion == "neutral" or $conclusion == "skipped" then "benign"
    elif $conclusion != "" then "failed"
    elif .status == "completed" then "failed"
    else "progress"
    end;'

######################################################################
# get_tag_target
# .what = the run a tag release waits on (publish, else deploy): its name and verdict
# .why  = one pick feeds both the name and the verdict, so the status line can
#         never name one run while it judges another
#
# usage: read -r target_name target_verdict < <(get_tag_target "$runs_json")
# returns: "publish.yml <verdict>" | "deploy.yml <verdict>" | "workflow"
#          where verdict = passed | benign | failed | progress (RUN_VERDICT_JQ_DEF)
######################################################################
get_tag_target() {
  local runs_json="$1"
  printf '%s' "$runs_json" | jq -r "$RUN_VERDICT_JQ_DEF"'
    ([.[] | select((.name // "") | test("publish"; "i"))] | first) as $publish
    | ([.[] | select((.name // "") | test("deploy"; "i"))] | first) as $deploy
    | if $publish != null then "publish.yml \($publish | run_verdict)"
      elif $deploy != null then "deploy.yml \($deploy | run_verdict)"
      else "workflow"
      end'
}

######################################################################
# get_tag_run_counts
# .what = the count of tag runs per verdict: failed, progress, settled
# .why  = the twin of parse_check_counts for tag runs; every count reads
#         RUN_VERDICT_JQ_DEF, so a neutral or skipped run settles, and no
#         predicate is copied by hand
#
# usage: read -r failed_count progress_count settled_count < <(get_tag_run_counts "$runs_json")
# returns: "<failed> <progress> <settled>", where settled = passed + benign
######################################################################
get_tag_run_counts() {
  local runs_json="$1"
  printf '%s' "$runs_json" | jq -r "$RUN_VERDICT_JQ_DEF"'
    "\([.[] | select(run_verdict == "failed")] | length) \([.[] | select(run_verdict == "progress")] | length) \([.[] | select(run_verdict == "passed" or run_verdict == "benign")] | length)"'
}

######################################################################
# get_tag_run_verdict
# .what = the one verdict of a tag release: passed, failed, inflight, or unfound
# .why  = the status and the watch both read it, so they cannot disagree; the
#         target run (publish, else deploy) decides when it has ended, else
#         the counts do, so a tag with no target run still ends red or green
# .note = a skipped or neutral target published naught, so it reads unfound,
#         never passed by the green of its peer runs
# .note = an unread count reads 0, so it can only fall toward unfound, never passed
#
# usage: tag_verdict=$(get_tag_run_verdict "$runs_json")
######################################################################
get_tag_run_verdict() {
  local runs_json="$1"
  local failed_count progress_count settled_count target_name target_verdict
  read -r failed_count progress_count settled_count < <(get_tag_run_counts "$runs_json")
  read -r target_name target_verdict < <(get_tag_target "$runs_json")

  # the target run decides, once it has ended
  if [[ "$target_verdict" == "passed" || "$target_verdict" == "failed" ]]; then
    echo "$target_verdict"
    return 0
  fi

  # a skipped or neutral target published naught, so the release is not found
  if [[ "$target_verdict" == "benign" ]]; then
    echo "unfound"
    return 0
  fi

  # else the counts decide, red before green
  if [[ "${progress_count:-0}" -gt 0 ]]; then
    echo "inflight"
    return 0
  fi
  if [[ "${failed_count:-0}" -gt 0 ]]; then
    echo "failed"
    return 0
  fi
  if [[ "${settled_count:-0}" -gt 0 ]]; then
    echo "passed"
    return 0
  fi
  echo "unfound"
}

######################################################################
# get_failed_tag_runs
# .what = the tag runs whose verdict is failed, as a json array
# .why  = one home for the red set of tag runs, read by the status, the
#         watch, and the failed-run display
#
# usage: failed_runs=$(get_failed_tag_runs "$runs_json")
######################################################################
get_failed_tag_runs() {
  local runs_json="$1"
  printf '%s' "$runs_json" | jq -c "$RUN_VERDICT_JQ_DEF"' [.[] | select(run_verdict == "failed")]'
}

######################################################################
# parse_check_counts
# parse check status JSON and return counts
#
# usage: counts=$(parse_check_counts "$status_json") || { echo "$counts"; return 1; }
# returns: "passed:N failed:N progress:N"
# .note = a jq fault fails loud on both streams and returns 1; it never yields
#         empty counts, which a reader would take as green. the refusal is the
#         value, so the caller echoes it, as with get_pr_status
######################################################################
parse_check_counts() {
  local status_json="$1"
  local counts

  counts=$(printf '%s' "$status_json" | jq -r "$CHECK_VERDICT_JQ_DEF"'
    [.statusCheckRollup[]? | check_verdict] as $verdicts
    | "passed:\($verdicts | map(select(. == "passed")) | length) failed:\($verdicts | map(select(. == "failed")) | length) progress:\($verdicts | map(select(. == "progress")) | length)"' 2>/dev/null) || counts=""

  # fail loud unless all three counts were read
  if [[ ! "$counts" =~ ^passed:[0-9]+\ failed:[0-9]+\ progress:[0-9]+$ ]]; then
    emit_both "$(
      print_turtle_header "bummer dude..."
      echo "🐚 git.release"
      echo "   └─ 💥 MalfunctionError: could not count the checks of this pr"
      echo "      ├─ this is not a green read: no check was counted"
      echo "      └─ its check list did not parse as a list of checks"
    )"
    return 1
  fi

  echo "$counts"
}

######################################################################
# get_failed_checks
# get details of failed checks
#
# usage: get_failed_checks "$status_json"
# returns: JSON array of failed checks with name, url, description
######################################################################
get_failed_checks() {
  local status_json="$1"

  printf '%s' "$status_json" | jq -c "$CHECK_VERDICT_JQ_DEF"' [.statusCheckRollup[]? | select(check_verdict == "failed") | {name: (.name // .context), url: (.detailsUrl // .targetUrl), conclusion: (if (.conclusion // "") != "" then .conclusion elif (.state // "") != "" then .state else "no conclusion" end)}]'
}

######################################################################
# get_oldest_started_at
# get the oldest startedAt timestamp from statusCheckRollup
# (for accurate "in action" time calculation)
#
# usage: get_oldest_started_at "$status_json"
# returns: epoch timestamp (seconds) or empty if not available
######################################################################
get_oldest_started_at() {
  local status_json="$1"
  local oldest_iso

  # get the oldest (minimum) startedAt from all checks
  oldest_iso=$(echo "$status_json" | jq -r '[.statusCheckRollup[]? | .startedAt // empty] | map(select(. != null and . != "")) | sort | .[0] // empty')

  if [[ -z "$oldest_iso" || "$oldest_iso" == "null" ]]; then
    return 0
  fi

  # convert ISO timestamp to epoch seconds
  date -d "$oldest_iso" +%s 2>/dev/null || return 0
}

######################################################################
# get_latest_completed_at
# get the latest completedAt timestamp from statusCheckRollup
# (for accurate "in action" duration when checks finish)
#
# usage: get_latest_completed_at "$status_json"
# returns: epoch timestamp (seconds) or empty if not available
######################################################################
get_latest_completed_at() {
  local status_json="$1"
  local latest_iso

  # get the latest (maximum) completedAt from all completed checks
  latest_iso=$(echo "$status_json" | jq -r '[.statusCheckRollup[]? | .completedAt // empty] | map(select(. != null and . != "")) | sort | .[-1] // empty')

  if [[ -z "$latest_iso" || "$latest_iso" == "null" ]]; then
    return 0
  fi

  # convert ISO timestamp to epoch seconds
  date -d "$latest_iso" +%s 2>/dev/null || return 0
}

######################################################################
# has_automerge
# check if automerge is enabled on PR
#
# usage: has_automerge "$status_json"
# returns: "true" or "false"
######################################################################
has_automerge() {
  local status_json="$1"
  local automerge

  automerge=$(echo "$status_json" | jq -r '.autoMergeRequest // empty')
  if [[ -n "$automerge" && "$automerge" != "null" ]]; then
    echo "true"
  else
    echo "false"
  fi
}

######################################################################
# needs_rebase
# check if PR needs rebase
#
# usage: needs_rebase "$status_json"
# returns: "true" or "false"
######################################################################
needs_rebase() {
  local status_json="$1"
  local merge_state

  merge_state=$(echo "$status_json" | jq -r '.mergeStateStatus // empty')
  if [[ "$merge_state" == "BEHIND" || "$merge_state" == "DIRTY" ]]; then
    echo "true"
  else
    echo "false"
  fi
}

######################################################################
# get_merge_state
# get the merge state status (BEHIND, DIRTY, CLEAN, etc.)
#
# usage: get_merge_state "$status_json"
# returns: merge state string (BEHIND, DIRTY, CLEAN, BLOCKED, etc.)
######################################################################
get_merge_state() {
  local status_json="$1"

  echo "$status_json" | jq -r '.mergeStateStatus // empty'
}

######################################################################
# has_conflicts
# check if PR has merge conflicts (DIRTY state)
#
# usage: has_conflicts "$status_json"
# returns: "true" or "false"
######################################################################
has_conflicts() {
  local status_json="$1"
  local merge_state

  merge_state=$(echo "$status_json" | jq -r '.mergeStateStatus // empty')
  if [[ "$merge_state" == "DIRTY" ]]; then
    echo "true"
  else
    echo "false"
  fi
}

######################################################################
# is_pr_merged
# check if PR is merged
#
# usage: is_pr_merged "$status_json"
# returns: "true" or "false"
######################################################################
is_pr_merged() {
  local status_json="$1"
  local state

  state=$(echo "$status_json" | jq -r '.state // empty')
  if [[ "$state" == "MERGED" ]]; then
    echo "true"
  else
    echo "false"
  fi
}

######################################################################
# get_pr_title
# get PR title from status JSON
#
# usage: get_pr_title "$status_json"
# returns: PR title string
######################################################################
get_pr_title() {
  local status_json="$1"

  echo "$status_json" | jq -r '.title // empty'
}

######################################################################
# the release meter gate, located beside this file
######################################################################
RELEASE_GATE_PATH="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/git.release._.guard_release_meter.sh"
RELEASE_USE_SPENT="false"
RELEASE_USES_LEFT=""
RELEASE_SPEND_NONCE=""

######################################################################
# .what = spend one release use, once per apply
# .why  = an --into prod apply arms two prs on one use; the second arm
#         finds the use already spent and spends naught
# .note = a refusal (blocked level, spent stamp, damaged file) exits the
#         skill with the gate's code: no arm runs on a refused spend
######################################################################
spend_release_use_before_arm() {
  if [[ "$RELEASE_USE_SPENT" == "true" ]]; then
    return 0
  fi
  local spend_output spend_status=0
  RELEASE_SPEND_NONCE="$$.$RANDOM$RANDOM.$(date +%s%N)"
  # an approval of the head grants the local level; the gate spends naught
  local approval_args=()
  if [[ -n "${RELEASE_APPROVED_BY:-}" ]]; then
    approval_args=(--approved-by "$RELEASE_APPROVED_BY")
  fi
  spend_output=$(bash "$RELEASE_GATE_PATH" --mode spend --spent-nonce "$RELEASE_SPEND_NONCE" "${approval_args[@]}") || spend_status=$?
  if [[ "$spend_status" -ne 0 ]]; then
    echo "$spend_output"
    exit "$spend_status"
  fi
  RELEASE_USE_SPENT="true"
  RELEASE_USES_LEFT="$spend_output"
}

######################################################################
# .what = return the use a failed arm spent
# .why  = a failed arm ships naught; to keep its use would cost the crew a
#         second human grant for a merge that never happened
# .note = compare-and-set: the refund writes uses+1 only while the stamp
#         still bears the nonce this apply's spend wrote. a human write since
#         the spend (set, block, del) dropped the nonce, so the human's value
#         stands. no executable entry raises the stamp, so no caller can
#         mint a use (r11 i007 blocker.1)
# .note = a refund that cannot be written is said aloud on both streams;
#         the stamp then stays spent, and the footer says so
######################################################################
refund_release_use() {
  local stamp_name="git.release.uses.jsonc"
  local stamp_file
  stamp_file="$(git rev-parse --show-toplevel)/.meter/$stamp_name"

  # an unlimited grant or an approval spent naught, so there is naught to refund
  if [[ "$RELEASE_USES_LEFT" == "infinite" || "$RELEASE_USES_LEFT" == "approval" ]]; then
    RELEASE_USE_SPENT="false"
    return 0
  fi

  # a human `del` removed the stamp since the spend: the revoke stands
  if [[ ! -e "$stamp_file" ]]; then
    RELEASE_USE_SPENT="false"
    RELEASE_USES_LEFT="0"
    echo "   ├─ release stamp not refunded"
    echo "   │  └─ a human removed it after the spend"
    return 0
  fi

  # read the stamp; a read that fails is a malfunction, never a human's change.
  # jq's own cause rides inside the tree line, never as a raw line beside it
  local stamp_read jq_cause
  if ! jq_cause=$(jq empty "$stamp_file" 2>&1 >/dev/null) \
    || ! stamp_read=$(jq -c --arg nonce "$RELEASE_SPEND_NONCE" \
      '{ ours: ((.spent // "") == $nonce and $nonce != ""), uses: .uses }' "$stamp_file" 2>/dev/null); then
    local read_failure
    read_failure="   ├─ 💥 MalfunctionError: could not refund the release use"$'\n'"   │  └─ .meter/$stamp_name could not be read${jq_cause:+ (jq: ${jq_cause//$'\n'/ })}"
    echo "$read_failure"
    echo "$read_failure" >&2
    return 1
  fi

  # the stamp no longer bears this spend's nonce: a human wrote it since; it stands
  if [[ "$(jq -r '.ours' <<< "$stamp_read")" != "true" ]]; then
    RELEASE_USE_SPENT="false"
    RELEASE_USES_LEFT="$(jq -r '.uses' <<< "$stamp_read")"
    echo "   ├─ release stamp not refunded"
    echo "   │  └─ a sponsor changed it after the spend"
    return 0
  fi

  # write uses+1 via temp-then-mv in the same dir; the nonce is dropped
  local uses_back=$(($(jq -r '.uses' <<< "$stamp_read") + 1))
  local file_temp="${stamp_file}.tmp.$$"
  if ! printf '{\n  "uses": %s\n}\n' "$uses_back" > "$file_temp" || ! mv -f "$file_temp" "$stamp_file"; then
    rm -f "$file_temp"
    local write_failure="   ├─ 💥 MalfunctionError: could not refund the release use"$'\n'"   │  └─ .meter/$stamp_name was not written"
    echo "$write_failure"
    echo "$write_failure" >&2
    return 1
  fi
  RELEASE_USE_SPENT="false"
  RELEASE_USES_LEFT="$uses_back"
}

######################################################################
# .what = arm a pr's merge: spend the release use, enable automerge, and
#         refund the use if the arm fails
# .why  = the arm is the one act that ships. spend and arm live in one leaf,
#         so no arm site can ship unbilled and no failed arm keeps a use
# usage: arm_release_merge "42"
# returns: 0 armed; 1 the arm failed (its use refunded where this arm spent it)
######################################################################
arm_release_merge() {
  local pr_number="$1"

  # spend first; an apply that already spent (the second hop) spends naught
  local spent_here="false"
  if [[ "$RELEASE_USE_SPENT" != "true" ]]; then
    spend_release_use_before_arm
    spent_here="true"
  fi

  # arm; a failed arm returns the use this arm spent, never an earlier hop's
  # an approval grants the head of the pr it read, so only that pr is pinned
  # to it; the release pr of the second hop is another head, never pinned
  local pin_head=""
  if [[ -n "$RELEASE_APPROVED_HEAD" && "$pr_number" == "${APPROVAL_PR_NUMBER:-}" ]]; then
    pin_head="$RELEASE_APPROVED_HEAD"
  fi
  if enable_automerge "$pr_number" "$pin_head"; then
    return 0
  fi
  if [[ "$spent_here" == "true" ]]; then
    refund_release_use || true
  fi

  # close the transport tree on the failure, on both streams: the arm shipped
  # naught, and a render that ends on an open branch reads as a hang
  local arm_failure="   └─ 💥 MalfunctionError: could not arm the merge of pr #$pr_number"$'\n'"      └─ gh printed the cause on stderr"
  echo "$arm_failure"
  echo "$arm_failure" >&2
  return 1
}

######################################################################
# enable_automerge
# enable automerge on PR via gh pr merge --auto --squash
# falls back to direct merge if automerge is unavailable (free tier orgs)
#
# handles "clean status" error: when PR is ready to merge now, gh returns
# "GraphQL: Pull request is in clean status (enablePullRequestAutoMerge)"
# this is NOT an error - it means the PR merged or can merge immediately.
# we suppress this specific error and let the caller check merge status.
#
# handles "automerge unavailable" error: when org/repo doesn't support
# automerge (free tier), falls back to direct merge via gh pr merge --squash
#
# an approved head pins the merge: with a second arg, gh merges only that head,
# so a push after the approval was read is refused, never shipped unreviewed
#
# usage: enable_automerge "42" ["<approved head sha>"]
# returns: 0 on success or "clean status", non-zero on actual errors
######################################################################
enable_automerge() {
  local pr_number="$1"
  local head_sha="${2:-}"
  local output
  local exit_code
  local pin_args=()
  if [[ -n "$head_sha" ]]; then
    pin_args=(--match-head-commit "$head_sha")
  fi

  # capture output and exit code; avoid set -e exit on failure
  # output goes to /dev/null on success (matches extant alias)
  output=$(gh pr merge "$pr_number" --auto --squash ${pin_args[@]+"${pin_args[@]}"} 2>&1) && exit_code=0 || exit_code=$?

  if [[ $exit_code -eq 0 ]]; then
    # suppress success output (alias sends to /dev/null)
    return 0
  fi

  # check for "clean status" error - PR is ready to merge now, not an error
  if echo "$output" | grep -qi "clean status"; then
    # suppress error, let caller check if PR merged
    return 0
  fi

  # check for automerge unavailable errors (free tier orgs, repo settings)
  # note: "not authorized" is a permissions error, NOT automerge unavailability
  # patterns: "Auto merge is not allowed for this repository", "not enabled"
  if echo "$output" | grep -qiE "(auto[- ]?merge is not allowed|not enabled|auto_merge_allowed)"; then
    # fallback to direct merge (without --auto)
    local direct_output
    local direct_exit_code
    direct_output=$(gh pr merge "$pr_number" --squash ${pin_args[@]+"${pin_args[@]}"} 2>&1) && direct_exit_code=0 || direct_exit_code=$?

    if [[ $direct_exit_code -eq 0 ]]; then
      # direct merge succeeded
      return 0
    fi

    # check for "clean status" on direct merge too
    if echo "$direct_output" | grep -qi "clean status"; then
      return 0
    fi

    # direct merge also failed - failloud with original automerge error + fallback error
    echo "automerge unavailable (free tier?): $output" >&2
    echo "direct merge also failed: $direct_output" >&2
    return $direct_exit_code
  fi

  # actual error - failloud
  echo "$output" >&2
  return $exit_code
}

######################################################################
# get_pr_reviews
# read every review on a PR, flattened to the fields the gate decides on
#
# .why  = the rest endpoint carries user.type and author_association,
#         which `gh pr view --json reviews` does not
# .note = under --paginate, --jq runs once per page; so --jq only flattens
#         each page to items, and `jq -s` gathers all pages into one array
#
# usage: get_pr_reviews pr_number="42"
# returns: JSON array of { login, type, association, state, submitted_at, commit_id }
#          non-zero on query failure (failloud to stderr)
######################################################################
GH_REVIEW_ITEMS_JQ='.[] | {login: .user.login, type: .user.type, association: .author_association, state: .state, submitted_at: .submitted_at, commit_id: .commit_id}'
get_pr_reviews() {
  local pr_number="" arg
  for arg in "$@"; do
    case "$arg" in
      pr_number=*) pr_number="${arg#pr_number=}" ;;
    esac
  done

  # read every page, flattened to items
  local items
  items=$(_gh_with_retry gh api -X GET --paginate "repos/{owner}/{repo}/pulls/$pr_number/reviews" \
    --jq "$GH_REVIEW_ITEMS_JQ") || return $?

  # gather all pages into one array
  echo "$items" | jq -s '.'
}

######################################################################
# get_pr_head_sha
# read the head commit of a PR
#
# .why  = the merge pins the head whose checks were read, so a push after
#         the read is refused by gh rather than shipped unchecked
#
# usage: get_pr_head_sha pr_number="42"
# returns: the 40-char head sha; non-zero if unread or empty (failloud to stderr)
######################################################################
get_pr_head_sha() {
  local pr_number="" arg
  for arg in "$@"; do
    case "$arg" in
      pr_number=*) pr_number="${arg#pr_number=}" ;;
    esac
  done

  local head_sha
  head_sha=$(_gh_with_retry gh api -X GET "repos/{owner}/{repo}/pulls/$pr_number" --jq '.head.sha') || return $?

  # an empty head cannot be compared against; fail closed
  # .note = stderr only, on purpose: callers capture stdout as the sha, so a
  #         stdout line would read as a head. each caller renders the
  #         qualified 💥 header to both streams
  if [[ -z "$head_sha" ]]; then
    echo "💥 MalfunctionError: pr #$pr_number has no head sha" >&2
    return 1
  fi
  echo "$head_sha"
}

######################################################################
# _jq_review_gate_rules
# the jq definitions both review-gate transformers decide by
#
# .why  = one set of rules for the verdict and for the cause it names, so
#         the two can never disagree
#
# approver  = the one place that says whose review counts (counts_as_approver):
#             a human with repo authority. today that means a login (a deleted
#             account reads `user: null` and cannot answer), not `type: Bot`,
#             no `[bot]` in login, not a seaturtle roster login, and
#             author_association OWNER, MEMBER, or COLLABORATOR. the pr author
#             never counts: github refuses a review of one's own pr
# decisive  = APPROVED, CHANGES_REQUESTED, DISMISSED (COMMENTED is not)
# stands    = an approval stands across later pushes, until github marks it
#             DISMISSED or the same approver asks for changes since; the
#             merge pin, not the review, binds what ships to the head read
# latest    = by submitted_at, per login
######################################################################
_jq_review_gate_rules() {
  echo '
    def counts_as_approver($robots): .login != null and .type != "Bot"
      and ((.login | contains("[bot]")) | not)
      and (.login as $l | ($robots | index($l)) == null)
      and (.association == "OWNER" or .association == "MEMBER" or .association == "COLLABORATOR");
    def is_decisive: .state == "APPROVED" or .state == "CHANGES_REQUESTED" or .state == "DISMISSED";
    def latest_decisive($robots):
      [ .[] | select(counts_as_approver($robots) and is_decisive) ]
      | group_by(.login) | map(sort_by(.submitted_at) | last);
    def who: if .login == null then "a deleted account" else "@" + .login end;
    def why_discounted($robots):
      if .login == null then "the account was deleted"
      elif .type == "Bot" or (.login | contains("[bot]")) then "it is a bot"
      elif (.login as $l | ($robots | index($l)) != null) then "it is a robot account"
      else "its author has no authority on the repo (association: " + (.association | ascii_downcase) + ")"
      end;
  '
}

######################################################################
# is_pr_approved
# decide whether a PR holds an approval that counts
#
# .what = approved iff, among reviews by approvers who count (the rule:
#         counts_as_approver, in _jq_review_gate_rules), some login's latest
#         decisive review is APPROVED and none's is CHANGES_REQUESTED
# .why  = a commit quota grants commits and pushes, never a merge; only one
#         who can answer for the change may approve it. a push since the
#         approval drops naught; github's dismissal or the approver's own
#         change request does
#
# usage: is_pr_approved reviews_json="$reviews_json" head_sha="$head_sha"
# returns: "true" or "false"; non-zero if the reviews json cannot be decided
######################################################################
is_pr_approved() {
  local reviews_json="" head_sha="" arg
  for arg in "$@"; do
    case "$arg" in
      reviews_json=*) reviews_json="${arg#reviews_json=}" ;;
      head_sha=*) head_sha="${arg#head_sha=}" ;;
    esac
  done

  # no head, no merge to pin; undecidable
  if [[ -z "$head_sha" ]]; then return 1; fi

  # robot roster, owned by keyrack.operations.sh: accounts no attribute can mark
  local robot_logins
  robot_logins=$(get_all_seaturtle_identity_logins)

  echo "$reviews_json" | jq -r --argjson robots "$robot_logins" "
    $(_jq_review_gate_rules)
    latest_decisive(\$robots) | map(.state)
    | (any(. == \"APPROVED\") and all(. != \"CHANGES_REQUESTED\"))
  "
}

######################################################################
# get_review_gate_cause
# name, in one line, why a PR holds no approval the gate counts
#
# .why  = "ask for a review" is the wrong next move when a review asked for
#         changes, or a review was dismissed, or a robot approved; the cause
#         tells the caller which
#
# usage: get_review_gate_cause reviews_json="$reviews_json"
# returns: one line, one fact, e.g. "no reviews yet"; non-zero if undecidable
# .note = one fact, never a chain: it renders as one branch beneath "pr #N
#         has no approval that counts" (rule.forbid.runon-branches)
######################################################################
get_review_gate_cause() {
  _get_review_gate_cause_and_act "$@" | jq -r '.why'
}

######################################################################
# get_review_gate_act
# name, in one line, the one act nearest the crew that would let an
# approval count
#
# .why  = a refusal shows only the act that fits its cause; the rest waits
#         behind `git.release.uses get` (progressive disclosure)
#
# usage: get_review_gate_act reviews_json="$reviews_json"
# returns: one line, one act, e.g. "ask for a review: its approval grants the release"
######################################################################
get_review_gate_act() {
  _get_review_gate_cause_and_act "$@" | jq -r '.act'
}

# .what = the cause and its act, from one branch, as { why, act }
# .why  = one jq branch per cause, so the act can never drift from the why
_get_review_gate_cause_and_act() {
  local reviews_json="" arg
  for arg in "$@"; do
    case "$arg" in
      reviews_json=*) reviews_json="${arg#reviews_json=}" ;;
    esac
  done

  local robot_logins
  robot_logins=$(get_all_seaturtle_identity_logins)

  echo "$reviews_json" | jq -c --argjson robots "$robot_logins" "
    $(_jq_review_gate_rules)
    latest_decisive(\$robots) as \$latest
    | [ .[] | select(.state == \"APPROVED\") | select(counts_as_approver(\$robots) | not) ] as \$discounted
    | def names(\$status): [ \$latest[] | select(.state == \$status) | who ] | join(\", \");
      \"ask for a review: its approval grants the release\" as \$ask
    | if names(\"CHANGES_REQUESTED\") != \"\" then
        { why: (\"changes requested by \" + names(\"CHANGES_REQUESTED\") + \", who must review again\"),
          act: (\"address the changes, then ask \" + names(\"CHANGES_REQUESTED\") + \" for a fresh look\") }
      elif names(\"DISMISSED\") != \"\" then
        { why: (\"the review by \" + names(\"DISMISSED\") + \" was dismissed\"),
          act: (\"ask \" + names(\"DISMISSED\") + \" for a fresh look\") }
      elif (\$discounted | length) > 0 then
        { why: (\"the approval by \" + (\$discounted[0] | who) + \" does not count, since \" + (\$discounted[0] | why_discounted(\$robots))),
          act: \"ask for a review from someone whose approval counts\" }
      elif length == 0 then
        { why: \"no reviews yet\", act: \$ask }
      elif all(.[]; .state == \"COMMENTED\") then
        { why: \"only comments so far, never an approval\", act: \$ask }
      else
        { why: \"no review from an approver who counts approved it\", act: \$ask }
      end
  "
}

######################################################################
# get_tag_runs
# list workflow runs for a tag
#
# usage: runs_json=$(get_tag_runs "v1.2.3") || { echo "$runs_json"; return 1; }
# returns: JSON array of runs with name, conclusion, status, url, startedAt
#          on unread runs: exit 1, the refusal as its value and on stderr
# .note = unread runs are never zero runs: zero runs reads as a clean tag,
#         so a gh fault must fail loud, never read green
######################################################################
get_tag_runs() {
  local tag="$1"
  local result
  local gh_exit=0

  result=$(_gh_with_retry gh run list --branch "$tag" --json name,conclusion,status,url,startedAt,updatedAt) || gh_exit=$?

  # guard: only a json array is the runs of a tag
  if [[ "$gh_exit" -eq 0 ]] && is_tag_runs_json "$result"; then
    echo "$result"
    return 0
  fi

  # unread runs: fail loud, never a green read
  emit_status_unreadable_refusal \
    subject="tag $tag" \
    by_hand="gh run list --branch $tag" \
    gh_exit="$gh_exit" \
    value="$result"
  return 1
}

######################################################################
# get_oldest_tag_run_started_at
# get the oldest startedAt timestamp from tag workflow runs
# (for accurate "in action" time calculation)
#
# usage: get_oldest_tag_run_started_at "$runs_json"
# returns: epoch timestamp (seconds) or empty if not available
######################################################################
get_oldest_tag_run_started_at() {
  local runs_json="$1"
  local oldest_iso

  # get the oldest (minimum) startedAt from all runs
  oldest_iso=$(echo "$runs_json" | jq -r '[.[] | .startedAt // empty] | map(select(. != null and . != "")) | sort | .[0] // empty')

  if [[ -z "$oldest_iso" || "$oldest_iso" == "null" ]]; then
    return 0
  fi

  # convert ISO timestamp to epoch seconds
  date -d "$oldest_iso" +%s 2>/dev/null || return 0
}

######################################################################
# get_latest_tag_run_completed_at
# get the latest updatedAt timestamp from completed tag workflow runs
# (for accurate "in action" duration when workflows finish)
#
# usage: get_latest_tag_run_completed_at "$runs_json"
# returns: epoch timestamp (seconds) or empty if not available
######################################################################
get_latest_tag_run_completed_at() {
  local runs_json="$1"
  local latest_iso

  # get the latest (maximum) updatedAt from completed runs
  latest_iso=$(echo "$runs_json" | jq -r '[.[] | select(.status == "completed") | .updatedAt // empty] | map(select(. != null and . != "")) | sort | .[-1] // empty')

  if [[ -z "$latest_iso" || "$latest_iso" == "null" ]]; then
    return 0
  fi

  # convert ISO timestamp to epoch seconds
  date -d "$latest_iso" +%s 2>/dev/null || return 0
}

######################################################################
# rerun_failed_workflows
# rerun failed workflows for a run ID
#
# usage: rerun_failed_workflows "12345678"
# returns: gh command output
######################################################################
rerun_failed_workflows() {
  local run_id="$1"

  _gh_with_retry gh run rerun "$run_id" --failed
}

######################################################################
# get_failed_step_name
# get the name of the failed step from a workflow run
#
# usage: get_failed_step_name "12345678"
# returns: step name or empty if unavailable
######################################################################
get_failed_step_name() {
  local run_id="$1"
  local result

  # query jobs and extract failed step name (matches extant alias pattern)
  result=$(_gh_with_retry gh run view "$run_id" --json jobs -q '.jobs[] | select(.conclusion == "failure") | (.steps[] | select(.conclusion == "failure") | .name) // .name' 2>/dev/null | head -1) || true

  echo "$result"
}

######################################################################
# get_run_duration
# get duration of a workflow run in seconds
#
# usage: get_run_duration "12345678"
# returns: duration in seconds, or empty if unavailable
######################################################################
get_run_duration() {
  local run_id="$1"
  local run_json
  local started_at updated_at
  local start_epoch end_epoch

  run_json=$(_gh_with_retry gh run view "$run_id" --json startedAt,updatedAt 2>/dev/null) || return 0

  started_at=$(echo "$run_json" | jq -r '.startedAt // empty')
  updated_at=$(echo "$run_json" | jq -r '.updatedAt // empty')

  if [[ -z "$started_at" || -z "$updated_at" ]]; then
    return 0
  fi

  # convert ISO timestamps to epoch seconds
  start_epoch=$(date -d "$started_at" +%s 2>/dev/null) || return 0
  end_epoch=$(date -d "$updated_at" +%s 2>/dev/null) || return 0

  echo $(( end_epoch - start_epoch ))
}

######################################################################
# format_duration
# format duration in seconds to human-readable "Xm Ys"
#
# usage: format_duration "154"
# returns: "2m 34s"
######################################################################
format_duration() {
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
# get_latest_tag
# get the most recent semver tag (fetches from remote first)
#
# usage: get_latest_tag
# returns: tag name (e.g., "v1.2.3")
######################################################################
get_latest_tag() {
  # fetch tags from remote to ensure we have latest
  git fetch --tags --quiet 2>/dev/null || true
  git tag --sort=-v:refname | head -1
}

# source shared keyrack operations (fetch_github_token)
source "$SKILL_DIR/../git.commit/keyrack.operations.sh"

######################################################################
# get_default_branch
# get the default branch name for the repo
#
# usage: get_default_branch
# returns: branch name (e.g., "main" or "master")
######################################################################
get_default_branch() {
  git symbolic-ref refs/remotes/origin/HEAD 2>/dev/null | sed 's@^refs/remotes/origin/@@' || echo "main"
}

######################################################################
# get_current_branch
# get the current branch name
#
# usage: get_current_branch
# returns: branch name
######################################################################
get_current_branch() {
  git rev-parse --abbrev-ref HEAD
}

######################################################################
# get_unpushed_count
# .what = count commits on HEAD that origin/<branch> lacks
# .why  = the F14 guard refuses a ship that would leave them behind, so a
#         count it cannot read must never pass as zero
#
# usage: get_unpushed_count
# returns: the count on stdout, exit 0; exit 1 with no stdout when
#          origin/<branch> is absent locally or the count fails
######################################################################
get_unpushed_count() {
  local branch
  branch=$(get_current_branch) || return 1
  git rev-parse --verify --quiet "refs/remotes/origin/$branch" >/dev/null || return 1
  git rev-list --count "origin/$branch..HEAD" 2>/dev/null || return 1
}

######################################################################
# is_remote_branch_deleted
# .what = does origin answer, and hold no branch by this name?
# .why  = a merged pr's branch is often deleted on origin and pruned here, so
#         the unpushed count has no ref to read. a deleted branch can take no
#         push, so the F14 guard has naught to protect. only a definite "absent"
#         (ls-remote exit 2) counts; an unreachable origin stays unreadable
#
# usage: is_remote_branch_deleted branch="turtle/feature-x"
# returns: 0 if origin answered and lacks the branch, 1 otherwise
######################################################################
is_remote_branch_deleted() {
  local branch="${1#branch=}"
  local exit_code=0
  git ls-remote --exit-code --heads origin "$branch" >/dev/null 2>&1 || exit_code=$?
  [[ "$exit_code" -eq 2 ]]
}

######################################################################
# emit_unpushed_refusal
# .what = the F14 refusals, on both streams: a count that cannot be read
#         (💥, exit 1) or commits the pr lacks (✋, exit 2)
# .why  = one leaf per refusal keeps the orchestrator a narrative, beside
#         emit_no_pr_refusal
#
# usage: emit_unpushed_unreadable_refusal branch="feat"
#        emit_unpushed_refusal branch="feat" count=2
######################################################################
emit_unpushed_unreadable_refusal() {
  local branch="${1#branch=}"
  local refusal
  refusal=$(
    print_turtle_header "bummer dude..."
    echo "🐚 git.release --mode apply"
    echo "   └─ 💥 MalfunctionError: could not count unpushed commits on $branch"
    echo "      └─ origin/$branch is absent from this tree, or cannot be read"
    echo ""
    echo "🥥 did you know?"
    echo "   ├─ push the branch, then release"
    echo "   └─ rhx git.commit.push --mode apply"
  )
  echo "$refusal"
  echo "$refusal" >&2
}

emit_unpushed_refusal() {
  local branch="" count=""
  local arg
  for arg in "$@"; do
    case "$arg" in
      branch=*) branch="${arg#branch=}" ;;
      count=*) count="${arg#count=}" ;;
    esac
  done
  local refusal
  refusal=$(
    print_turtle_header "bummer dude..."
    echo "🐚 git.release --mode apply"
    echo "   └─ ✋ ConstraintError: $count unpushed commit(s) on $branch"
    echo "      └─ the pr has only what was pushed"
    echo ""
    echo "🥥 did you know?"
    echo "   ├─ push first, then release"
    echo "   └─ rhx git.commit.push --mode apply"
  )
  echo "$refusal"
  echo "$refusal" >&2
}

######################################################################
# is_apply_from_feature
# .what = is this an apply that ships a feature branch's pr (not --from main)?
# .why  = the pre-gate refusals (no pr, unpushed commits) apply only there
#
# usage: is_apply_from_feature mode="$MODE" from="$GOAL_FROM"
# returns: 0 if so, 1 otherwise
######################################################################
is_apply_from_feature() {
  local mode="" from=""
  local arg
  for arg in "$@"; do
    case "$arg" in
      mode=*) mode="${arg#mode=}" ;;
      from=*) from="${arg#from=}" ;;
    esac
  done
  [[ "$mode" == "apply" && "$from" != "main" ]]
}

######################################################################
# is_apply_of_own_branch
# .what = is this an apply that ships the branch this tree has checked out?
# .why  = only then can local commits the pr lacks exist to be left behind (F14)
#
# usage: is_apply_of_own_branch mode= from= release= current=
# returns: 0 if so, 1 otherwise
######################################################################
is_apply_of_own_branch() {
  local mode="" from="" release="" current=""
  local arg
  for arg in "$@"; do
    case "$arg" in
      mode=*) mode="${arg#mode=}" ;;
      from=*) from="${arg#from=}" ;;
      release=*) release="${arg#release=}" ;;
      current=*) current="${arg#current=}" ;;
    esac
  done
  is_apply_from_feature mode="$mode" from="$from" && [[ "$release" == "$current" ]]
}

######################################################################
# is_approval_read_due
# .what = does this run read a pr approval as the release grant?
# .why  = only the meter's readers need it: an apply, and a bare plan that
#         previews the meter. --watch and --retry read no meter, and the
#         --from main path keeps the stamp rules alone (F3)
#
# usage: is_approval_read_due mode= from= watch= retry=
# returns: 0 if so, 1 otherwise
######################################################################
is_approval_read_due() {
  local mode="" from="" watch="" retry=""
  local arg
  for arg in "$@"; do
    case "$arg" in
      mode=*) mode="${arg#mode=}" ;;
      from=*) from="${arg#from=}" ;;
      watch=*) watch="${arg#watch=}" ;;
      retry=*) retry="${arg#retry=}" ;;
    esac
  done
  if [[ "$from" == "main" ]]; then return 1; fi
  if [[ "$mode" == "apply" ]]; then return 0; fi
  [[ "$mode" == "plan" && "$watch" != "true" && "$retry" != "true" ]]
}

######################################################################
# as_short_sha
# .what = abbreviate a commit sha to its first 7 chars, for a render
# .why  = one named transformer for the abbreviation, so a render never slices inline
#
# usage: as_short_sha sha=
######################################################################
as_short_sha() {
  local sha="" arg
  for arg in "$@"; do
    case "$arg" in
      sha=*) sha="${arg#sha=}" ;;
    esac
  done
  echo "${sha:0:7}"
}

######################################################################
# as_one_line_cause
# .what = the first line of a fault text, with any tree glyph and edge space
#         cut, for a `cause:` branch of a render
# .why  = the fault text a read wrote is gh's own words, then the reader's
#         gloss of them. the branch names one cause, gh's; a glue of every line
#         is a run-on (rule.forbid.runon-branches), and the gloss repeats what
#         the headline already says
#
# usage: as_one_line_cause text=
######################################################################
as_one_line_cause() {
  local text="" arg
  for arg in "$@"; do
    case "$arg" in
      text=*) text="${arg#text=}" ;;
    esac
  done
  # an alternation of whole glyphs, never a bracket class: a C locale splits a
  # glyph into bytes inside brackets
  printf '%s\n' "$text" | sed -E 's/^( |	|│|├|└|─)+//; s/[[:space:]]+$//' | grep -m1 -v '^$' || true
}

######################################################################
# get_review_gate_approver
# .what = the login whose approval the gate counts, for the footer
# .why  = the crew and the sponsor see whose review granted the release
# .note = decides by _jq_review_gate_rules, the same rules as
#         is_pr_approved; call it only once that read says "true"
#
# usage: get_review_gate_approver reviews_json=
# returns: one login; non-zero if undecidable
######################################################################
get_review_gate_approver() {
  local reviews_json="" arg
  for arg in "$@"; do
    case "$arg" in
      reviews_json=*) reviews_json="${arg#reviews_json=}" ;;
    esac
  done

  local robot_logins
  robot_logins=$(get_all_seaturtle_identity_logins)

  echo "$reviews_json" | jq -r --argjson robots "$robot_logins" "
    $(_jq_review_gate_rules)
    latest_decisive(\$robots) | sort_by(.submitted_at)
    | [ .[] | select(.state == \"APPROVED\") ] | last | .login // empty
  "
}

######################################################################
# set_release_approval_from_pr
# .what = read a feature pr's reviews and head, and record whether an
#         approval that counts stands on the pr, as the release grant
# .why  = an approval that stands grants the local level of the release
#         meter, as a stamp would, and spends no use (F4). the head read here
#         is what the merge pins. the read is #1345's (F8)
# .note = sets globals, so call it bare, never in $( ):
#         RELEASE_APPROVED_BY   the approver's login, or empty
#         RELEASE_APPROVED_HEAD the head sha read, which the merge pins
#         RELEASE_APPROVAL_CAUSE that no approval counts, or the read failed; or empty
#         RELEASE_APPROVAL_WHY   why none counts, one fact; empty on a read fault
#         RELEASE_APPROVAL_READ_FAULT the gh text, when a read failed
#
# usage: set_release_approval_from_pr pr_number="42"
# returns: 0 read; 1 the reviews or the head could not be read (no approval
#          recorded; the cause says so)
######################################################################
RELEASE_APPROVED_BY=""
RELEASE_APPROVED_HEAD=""
RELEASE_APPROVAL_CAUSE=""
RELEASE_APPROVAL_WHY=""; RELEASE_APPROVAL_ACT=""
RELEASE_APPROVAL_READ_FAULT=""
set_release_approval_from_pr() {
  local pr_number="" arg
  for arg in "$@"; do
    case "$arg" in
      pr_number=*) pr_number="${arg#pr_number=}" ;;
    esac
  done

  RELEASE_APPROVED_BY=""
  RELEASE_APPROVED_HEAD=""
  RELEASE_APPROVAL_CAUSE=""
  RELEASE_APPROVAL_WHY=""; RELEASE_APPROVAL_ACT=""
  RELEASE_APPROVAL_READ_FAULT=""

  # read the head and every review; a failed read records no approval, and
  # keeps the real cause for the caller to surface
  local head_sha reviews_json verdict fault_file
  fault_file=$(mktemp)
  if ! head_sha=$(get_pr_head_sha pr_number="$pr_number" 2>"$fault_file") \
    || ! reviews_json=$(get_pr_reviews pr_number="$pr_number" 2>"$fault_file") \
    || ! verdict=$(is_pr_approved reviews_json="$reviews_json" head_sha="$head_sha" 2>"$fault_file"); then
    RELEASE_APPROVAL_READ_FAULT=$(cat "$fault_file")
    rm -f "$fault_file"
    RELEASE_APPROVAL_CAUSE="the reviews on pr #$pr_number could not be read"
    return 1
  fi
  rm -f "$fault_file"

  # not approved: name why, for the refusal and the plan preview
  if [[ "$verdict" != "true" ]]; then
    RELEASE_APPROVAL_CAUSE="pr #$pr_number has no approval that counts"
    RELEASE_APPROVAL_WHY="$(get_review_gate_cause reviews_json="$reviews_json")"
    RELEASE_APPROVAL_ACT="$(get_review_gate_act reviews_json="$reviews_json")"
    return 0
  fi

  # approved: record who, and on which head
  RELEASE_APPROVED_BY=$(get_review_gate_approver reviews_json="$reviews_json")
  RELEASE_APPROVED_HEAD="$head_sha"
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
# show failed tag runs with links (watch context)
# matches structure of show_failed_checks but for tag workflow runs
# and uses watch-level indentation
######################################################################
show_failed_tag_runs() {
  local runs_json="$1"
  local in_progress_count="${2:-0}"

  # get failed runs
  local failed_runs
  failed_runs=$(get_failed_tag_runs "$runs_json")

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
# freshness-check operations for and_then_await
# these operations check that artifacts come AFTER a prior merge
######################################################################

######################################################################
# .what = get fresh release PR (commit-based freshness)
# .why  = ensures release PR comes AFTER the squash merge just performed,
#         prevents stale PRs from prior runs from pickup
#
# usage: get_fresh_release_pr prior_merge_commit
# returns: PR JSON (number, title, headRefOid) if fresh, empty if stale/not found
######################################################################
get_fresh_release_pr() {
  local prior_merge_commit="$1"
  local pr_json

  # try open PRs first
  pr_json=$(_gh_with_retry gh pr list --state open --json number,title,headRefOid --jq '.[] | select(.title | startswith("chore(release):"))')

  if [[ -n "$pr_json" ]]; then
    # check freshness via head commit
    local head_commit
    head_commit=$(echo "$pr_json" | jq -r '.headRefOid')

    # fetch the head commit so git merge-base can check ancestry locally
    git fetch origin "$head_commit" --quiet 2>/dev/null || true

    if git merge-base --is-ancestor "$prior_merge_commit" "$head_commit" 2>/dev/null; then
      echo "$pr_json"
      return 0
    fi
    # stale open PR - continue to check merged
  fi

  # try merged PRs (release PR might already be merged)
  pr_json=$(_gh_with_retry gh pr list --state merged --json number,title,mergeCommit --jq '.[] | select(.title | startswith("chore(release):"))' | head -n 1)

  if [[ -n "$pr_json" ]]; then
    # check freshness via merge commit (the squash commit on main)
    local merge_commit
    merge_commit=$(echo "$pr_json" | jq -r '.mergeCommit.oid')

    if git merge-base --is-ancestor "$prior_merge_commit" "$merge_commit" 2>/dev/null; then
      echo "$pr_json"
      return 0
    fi
    # stale merged PR
  fi

  # no fresh release PR found
  echo ""
}

######################################################################
# .what = get fresh release tag (commit-based freshness)
# .why  = ensures tag comes AFTER the squash merge just performed,
#         prevents stale tags from prior runs from pickup
#
# usage: get_fresh_release_tag expected_tag prior_merge_commit
# returns: tag commit sha if fresh, empty if stale/not found
######################################################################
get_fresh_release_tag() {
  local expected_tag="$1"
  local prior_merge_commit="$2"
  local tag_commit

  # fetch tags to ensure we have latest
  git fetch --tags --quiet 2>/dev/null || true

  # check if tag exists
  tag_commit=$(git rev-parse "refs/tags/$expected_tag" 2>/dev/null) || true

  # if tag not found, return empty
  if [[ -z "$tag_commit" ]]; then
    echo ""
    return 0
  fi

  # fetch the tag commit so git merge-base can check ancestry locally
  git fetch origin "$tag_commit" --quiet 2>/dev/null || true

  # check freshness: prior_merge_commit must be ancestor of tag_commit
  if git merge-base --is-ancestor "$prior_merge_commit" "$tag_commit" 2>/dev/null; then
    echo "$tag_commit"
  else
    # stale: tag_commit is not descended from prior_merge_commit
    echo ""
  fi
}

######################################################################
# .what = get release-please workflow status
# .why  = provides diagnostic info on timeout (why artifact did not appear)
#
# usage: get_release_please_status
# returns: JSON with status, conclusion, url; or "not_found"
######################################################################
get_release_please_status() {
  local run_json
  local default_branch

  # get default branch name
  default_branch=$(get_default_branch)

  # query release workflow runs on default branch
  # note: workflow name varies by repo (release.yml, release-please.yml, etc.)
  run_json=$(_gh_with_retry gh run list --workflow release.yml --branch "$default_branch" --limit 1 --json status,conclusion,url 2>/dev/null) || true

  # check if we got results
  if [[ -z "$run_json" || "$run_json" == "[]" ]]; then
    echo "not_found"
    return 0
  fi

  # extract first run
  echo "$run_json" | jq -c '.[0]'
}

######################################################################
# .what = every comment of a pr as rows, each review row with its thread state
# .why  = the release gate judges the rows `git.pull.comment get` judges, read
#         under the credential this run already holds
#
# usage: get_all_pr_comment_rows "42"
# returns: json array of rows (git.pull.comment.rows.sh); on a failed read,
#          exit nonzero with gh's own words on stderr
# .note  = gh fills {owner}/{repo} from the cwd's repo, in an endpoint and in
#          a -F value alike; the `gh api` manual's own graphql example passes
#          -F owner='{owner}' -F name='{repo}' (cli.github.com/manual/gh_api)
######################################################################
get_all_pr_comment_rows() {
  local pr_number="$1"
  local issue_pages review_pages issue_list review_list rows thread_pages thread_states

  # read both comment lists, every page
  issue_pages=$(_gh_with_retry gh api --method GET --paginate "repos/{owner}/{repo}/issues/$pr_number/comments") || return 1
  review_pages=$(_gh_with_retry gh api --method GET --paginate "repos/{owner}/{repo}/pulls/$pr_number/comments") || return 1
  issue_list=$(as_list_from_gh_pages "$issue_pages") || return 1
  review_list=$(as_list_from_gh_pages "$review_pages") || return 1
  rows=$(as_comment_rows_from_gh_lists "$issue_list" "$review_list") || return 1

  # name each review thread open or resolved, only when a review row exists
  if [[ "$(as_count_of_rows "$review_list")" != "0" ]]; then
    thread_pages=$(_gh_with_retry gh api graphql --paginate -f query="$COMMENT_REVIEW_THREADS_QUERY" -F owner='{owner}' -F name='{repo}' -F pr="$pr_number") || return 1
    thread_states=$(as_thread_states_from_graphql "$thread_pages" "$pr_number") || return 1
    rows=$(as_rows_with_thread_state "$rows" "$thread_states") || return 1
  fi

  printf '%s' "$rows"
}

######################################################################
# .what = drive a pr's automerge to off; idempotent
# .why  = automerge is server-side: while a comment waits on an answer,
#         github would merge past the refusal the moment checks land
#
# usage: disable_automerge "42"
# returns: 0 once automerge reads off; nonzero with gh's words on stderr
# .note  = a disable that fails on a pr already off (a stale read, a
#          concurrent disable) has reached its goal, so it returns 0
######################################################################
disable_automerge() {
  local pr_number="$1" rc=0 err automerge_on

  # ask github to turn automerge off; hold gh's words until the outcome is known
  err=$(_gh_with_retry gh pr merge "$pr_number" --disable-auto 2>&1 >/dev/null) || rc=$?
  [[ "$rc" == "0" ]] && return 0

  # converge: automerge already off is the goal state, not a failure
  automerge_on=$(_gh_with_retry gh pr view "$pr_number" --json autoMergeRequest --jq '.autoMergeRequest != null' 2>/dev/null) || automerge_on="unknown"
  [[ "$automerge_on" == "false" ]] && return 0

  # still on, or unreadable: fail with gh's own words
  echo "$err" >&2
  return "$rc"
}
