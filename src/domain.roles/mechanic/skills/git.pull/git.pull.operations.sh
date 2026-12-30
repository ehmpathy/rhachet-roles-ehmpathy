#!/usr/bin/env bash
######################################################################
# .what = shared operations for git.pull.title, git.pull.description, and
#         git.pull.approval
#
# .why  = the title and description verbs read and write one field of one
#         pull; the approval verb drops a review on one pull. the repo fence,
#         the auth split, the pull lookup, the refusals, and the hash already
#         live in git.pull.comment's ops; this file sources them and adds only
#         the pull-field read + write and the review reads + writes
#
# usage:
#   source "$SKILL_DIR/../git.pull/git.pull.operations.sh"
#
# .note = it lives in a neutral git.pull/ dir, apart from either noun, so
#         neither title nor description reaches into the other's folder
#
# guarantee:
#   - sources only; runs naught on its own beyond what the comment ops run
#   - every gh call goes through a communicator; the verbs never call gh
######################################################################

PULL_OPS_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# .why = reuse, not copy: one fence, one auth, one refusal shape across the
#        git.pull.* family (fulcrum F6)
# shellcheck source=../git.pull.comment/git.pull.comment.operations.sh
source "$PULL_OPS_DIR/../git.pull.comment/git.pull.comment.operations.sh"
# .why = the description set signs a body with the one pr body attribution
# shellcheck source=../git/git.attribution.operations.sh
source "$PULL_OPS_DIR/../git/git.attribution.operations.sh"

# .what = check --output for a pull-field get: tree, json, or text
# .why  = text prints the bare field to stdout, for a direct call of the skill file
#         (fulcrum F9); via rhx, `get --into <path>` carries the bare field instead
check_pull_get_output_arg() {
  is_arg_in_enum "$1" tree json text || fail_comment_constraint "--output must be tree, json, or text, got '$1'" "--output tree (the default)"
}

# .what = set the pull a verb acts on: the repo, the credential, its login,
#         then the pull number (COMMENT_PR)
# .why  = each step reads the one before it, so the order lives here, once,
#         rather than in each of the four verbs
# .note = args: --which value, --in value, the skill name, --auth value
set_pull_target() {
  local pr_in="$1" repo_in="$2" skill="$3" auth="$4"
  set_comment_repo "$repo_in" "$skill"
  set_comment_auth "$auth"
  set_comment_login
  set_comment_pr "$pr_in" "$repo_in" "$skill"
}

# .what = a title with \r, tail newlines, and the blanks around each line dropped
# .why  = github stores a title without blanks at its ends; a title sent with
#         them would read back different and never converge to a no-op
as_pull_title_trimmed() {
  as_body_trimmed | sed -e 's/^[[:space:]]*//' -e 's/[[:space:]]*$//'
}

# .what = exit 0 when the text holds no visible character
# .why  = a body of blanks alone would wipe the pull; the set verbs refuse it
is_text_wordless() {
  [[ -z "${1//[[:space:]]/}" ]]
}

# .what = one field of a pull's json, \r dropped and tail newlines trimmed
# .why  = github rewrites line ends; a compare must read text, not line ends
as_pull_field_from_json() {
  local field="$1"
  jq -j --arg f "$field" '.[$f] // ""' | as_body_trimmed
}

# .what = the web url of a pull, from its json; empty when github sends none
# .why  = every verb shows the url; one named read, not a jq filter per verb
as_pull_url_from_json() {
  jq -r '.html_url // ""'
}

# .what = check an --into path: empty (no file), or an untracked file path inside this repo
# .why  = get writes the one file it names; a path outside the repo, a directory, or a
#         file git tracks is refused before any gh call, so a typo cannot clobber work
# .note = args: the --into value, then the paved file the fix names (./.temp/body.md, ./.temp/title.md)
check_pull_field_file_arg() {
  local into="$1" paved="$2" root abs
  [[ -z "$into" ]] && return 0
  root="$(git rev-parse --show-toplevel 2>/dev/null)" || fail_comment_constraint "--into needs a git repo at the cwd" "run it from inside the repo"
  abs="$(realpath -m -- "$into")"
  [[ "$abs" == "$root/"* ]] || fail_comment_constraint "--into must name a path inside this repo, got '$into'" "--into $paved"
  [[ -d "$abs" ]] && fail_comment_constraint "--into names a directory, not a file: '$into'" "--into $paved"
  git -C "$root" ls-files --error-unmatch -- "$abs" >/dev/null 2>&1 &&
    fail_comment_constraint "--into names a file git tracks; get never overwrites one: '$into'" "--into $paved"
  return 0
}

# .what = write a pull field, bare, into a file; its parent dir is made if absent
# .why  = a round trip through a file carries the exact text: no rhx header, no
#         shell redirect; set --from reads it back as is
set_pull_field_into_file() {
  local text="$1" into="$2"
  mkdir -p -- "$(dirname -- "$into")"
  printf '%s\n' "$text" >"$into"
}

# .what = the target flags of a hint, as the caller named them
# .why  = a verb with no --which acts on this branch's pull, so its hint does too;
#         --which and --in ride the hint only when the caller typed them
# .note = args: the --which value, the --in value, as given. any auth but the
#         default as-ehmpath rides the hint: a copy that dropped a via- value
#         would run under the default walk, and act as a different login
as_pull_cmd_target() {
  local pr_in="$1" repo_in="$2" out=""
  [[ -n "$pr_in" ]] && out="--which $pr_in"
  [[ -n "$repo_in" ]] && out="${out:+$out }--in $repo_in"
  [[ -n "$COMMENT_AUTH" && "$COMMENT_AUTH" != "as-ehmpath" ]] && out="${out:+$out }--auth $COMMENT_AUTH"
  echo "$out"
}

# .what = the kind and line of the first secret-shaped value in a text; empty if none
# .why  = a pull's words are public to every reader of the repo; a token pasted into
#         a title or body would leak the moment it is set. the value is never echoed
# .note = output: '<kind>:<line>'. kinds: github token, aws access key, private key,
#         slack token, stripe live key, api secret key, google api key
get_one_pull_text_secret_shape() {
  local text="$1" shape kind pattern hit
  local -a shapes=(
    'github token|(ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{22,}'
    'aws access key|(AKIA|ASIA)[A-Z0-9]{16}'
    'private key|-----BEGIN [A-Z ]*PRIVATE KEY-----'
    'slack token|xox[abprs]-[A-Za-z0-9-]{10,}'
    'stripe live key|(sk|rk)_live_[A-Za-z0-9]{16,}'
    'api secret key|sk-(ant-)?[A-Za-z0-9_-]{20,}'
    'google api key|AIza[0-9A-Za-z_-]{35}'
  )
  for shape in "${shapes[@]}"; do
    kind="${shape%%|*}"
    pattern="${shape#*|}"
    hit="$(printf '%s\n' "$text" | grep -nE -m1 -- "$pattern" | cut -d: -f1)" || true
    [[ -n "$hit" ]] && { echo "$kind:$hit"; return 0; }
  done
  return 0
}

# .what = refuse a title or body that holds a secret-shaped value, before any gh call
# .why  = once set, the pull shows the value to every reader and its edit history keeps
#         it; no plan or apply may carry it there. names the kind and line, never the value
# .note = args: the text, the field (title, body), the source (--from value)
check_pull_text_holds_no_secret() {
  local text="$1" field="$2" from="$3" found
  found="$(get_one_pull_text_secret_shape "$text")"
  [[ -z "$found" ]] && return 0
  fail_comment_constraint "the $field from '$from' holds a secret-shaped value; a pull shows its words to every reader" \
    "shape: ${found%%:*}, line ${found##*:} (the value is not echoed)" \
    "remove the value from the $field, then rerun; a credential belongs in the keyrack, never in a pull"
}

# .what = a pull's state, from its json: open, closed, or merged
# .why  = github reports a merged pull as closed with a merged_at stamp; a set
#         plan names which, since a merged title is already the squash header
as_pull_state_from_json() {
  jq -r 'if (.merged_at // null) != null then "merged" else (.state // "") end'
}

# .what = the login that opened a pull, from its json; empty when github sends none
# .why  = a set writes only a pull its own credential opened (check_pull_by_self)
as_pull_author_from_json() {
  jq -r '.user.login // ""'
}

# .what = the caller's command under another credential, in plan
# .why  = a pull opened under the other --auth is the caller's own; the hint
#         names the exact command that previews the set under it
# .note = args: the skill, the --auth value, then the argv the verb received
as_pull_cmd_under_auth() {
  local skill="$1" auth="$2"
  shift 2
  local args=() skip=0 arg
  for arg in "$@"; do
    if [[ "$skip" == "1" ]]; then
      skip=0
      continue
    fi
    case "$arg" in
      --auth) skip=1; continue ;;
      --auth=*) continue ;;
    esac
    args+=("$arg")
  done
  echo "$(as_comment_cmd_in_mode "$skill" plan "${args[@]}") --auth $auth"
}

# .what = is this pull author ours: this login, or, when a roster robot acts, any
#         roster robot?
# .why  = one box opens a pull as the app bot, then acts as the robot user once the
#         app token is refused; both logins are one crew, so the pull stays its own.
#         a human's pull is never ours
is_pull_author_ours() {
  local author="$1"
  is_author_self "$author" && return 0
  is_ehmpath_robot_login "$COMMENT_LOGIN" && is_ehmpath_robot_login "$author"
}

# .what = refuse a write on a pull that is not ours (is_pull_author_ours)
# .why  = a driver writes to its own pull (the wish); a pull a human opened is
#         theirs to word and to review. the comment verbs refuse a foreign comment
#         the same way (is_author_self), so the family keeps one ownership rule
# .note = args: the pull json, the skill, a prefix for the hint command (a stdin
#         pipe, or empty), then the argv the verb received. runs before the
#         verdict, so a plan never shows green for an apply it refuses. on a pass it
#         stamps PULL_WRITE_PR, which set_one_gh_pull_field demands before it writes
PULL_WRITE_PR=""
check_pull_by_self() {
  local pull="$1" skill="$2" prefix="$3" author who note=""
  shift 3
  author="$(printf '%s' "$pull" | as_pull_author_from_json)"
  is_pull_author_ours "$author" && { PULL_WRITE_PR="$COMMENT_PR"; return 0; }
  who="${author:-its author}"
  # a stdin pipe prefix names the paved round-trip file; say so, since the caller may have piped another
  [[ -n "$prefix" ]] && note="; pipe the same $([[ "$skill" == *title* ]] && echo title || echo body) in again"
  fail_comment_constraint "$COMMENT_REPO#$COMMENT_PR was opened by ${author:-an unknown login}, not by $COMMENT_LOGIN ($COMMENT_AUTH)" \
    "a write lands only on a pull this login opened, or one a robot of the roster opened when a robot acts" \
    "${prefix}$(as_pull_cmd_under_auth "$skill" "$(as_auth_other auth="$COMMENT_AUTH" author="$author")" "$@")   # if $who is that login: plan, then add --mode apply${note}"$'\n'"ask $who to set it; this credential may not"
}

# .what = the repair line: each strip the set made, then the footer append
# .why  = the plan and the apply tree name what the set changed in the caller's body
# .note = args: each repair, as reported by get_all_pr_body_repairs
as_pull_repair_summary() {
  local repair summary=""
  for repair in "$@"; do summary+="$repair; "; done
  printf '%s' "${summary}appended the seaturtle footer"
}

# .what = text indented under a tree branch, blank tails dropped from each line
# .why  = a get or a plan shows a body inside its tree; the indent is the branch
# .note = args: the indent to prefix each line with
as_tree_indented_text() {
  local indent="$1"
  sed -e "s/^/$indent/" -e 's/ *$//'
}

# .what = write one field of pull N from a file; prints the response json
# .why  = the write and its failure classification live beside the read. a 422
#         names the field github refused, with the fix for that field (fulcrum F8).
#         a write with no ownership pass for this pull fails loud: a verb that skips
#         check_pull_by_self cannot reach the PATCH
set_one_gh_pull_field() {
  local field="$1" pr="$2" value_file="$3" fix_422="$4"
  local endpoint="repos/$COMMENT_REPO/pulls/$pr" err out rc=0 detail
  [[ -n "$PULL_WRITE_PR" && "$PULL_WRITE_PR" == "$pr" ]] ||
    fail_comment_malfunction "set_one_gh_pull_field: no ownership pass for $COMMENT_REPO#$pr" "check_pull_by_self must pass for this pull before a write"
  err="$(mktemp)"
  out="$(jq -n --arg f "$field" --rawfile v "$value_file" '{($f): $v}' | run_gh_as_auth api --method PATCH "$endpoint" --input - 2>"$err")" || rc=$?
  detail="$(cat "$err")"
  rm -f "$err"
  [[ "$rc" == "0" ]] && { printf '%s' "$out"; return 0; }
  if [[ "$detail" == *"(HTTP 422)"* ]]; then
    local detail_lines=()
    mapfile -t detail_lines <<<"$detail"
    fail_comment_constraint "github refused the $field of $COMMENT_REPO#$pr" "${detail_lines[@]/#/detail: }" "$fix_422"
  fi
  fail_gh_call "PATCH $endpoint ($field)" "$detail"
}

######################################################################
# reviews: the reads and writes of git.pull.approval
######################################################################

# .what = the approvals that stand on a pull, one compact json per line:
#         { id, login, commit_id, requestable }
# .why  = an approval stands while its login's latest decisive review
#         (APPROVED, CHANGES_REQUESTED, DISMISSED) is APPROVED; a comment never
#         moves it. git.release reads a stand the same way
# .note = args: the reviews json array, then a login to narrow to, or empty
as_standing_approvals_from_reviews() {
  local reviews="$1" who="$2"
  printf '%s' "$reviews" | jq -c --arg who "$who" '
    [ .[] | select(.user.login != null)
      | select(.state == "APPROVED" or .state == "CHANGES_REQUESTED" or .state == "DISMISSED") ]
    | group_by(.user.login) | [ .[] | sort_by(.submitted_at) | last ]
    | [ .[] | select(.state == "APPROVED") | select($who == "" or .user.login == $who) ]
    | sort_by(.submitted_at) | .[]
    | { id, login: .user.login, commit_id: (.commit_id // ""),
        requestable: ((.user.type // "") != "Bot" and ((.user.login | contains("[bot]")) | not)) }'
}

# .what = the http status a gh failure names, e.g. 403; empty when it names none
# .why  = a refused review write reports the status github sent, never a guess
as_gh_status_from_detail() {
  [[ "$1" =~ \(HTTP\ ([0-9]{3})\) ]] && echo "${BASH_REMATCH[1]}"
  return 0
}

# .what = fail loud on a review write github refused: the login, the status, github's words
# .why  = a refusal names exactly who github turned away and why, so the first real
#         refusal reads as a diagnosis. a 5xx or a rate limit is transient, so exit 1
# .note = args: what was attempted, the gh detail, then the cure a human can act on.
#         no rerun under another --auth is named: a human login is refused on a pull a
#         robot opened, so that cure would lead nowhere
fail_review_write() {
  local what="$1" detail="$2" cure="$3" status first joined
  status="$(as_gh_status_from_detail "$detail")"
  first="${detail%%$'\n'*}"
  local details=("login: $COMMENT_LOGIN ($COMMENT_AUTH)" "status: ${status:-none named}" "github: $first")
  if [[ "$status" == 5* || "${detail,,}" == *"rate limit"* ]]; then
    joined="$(printf '%s\n' "${details[@]}")"
    fail_comment_malfunction "github failed $what" "$joined" \
      "rerun the same command after a pause: an approval already dropped reads as dropped, and is not dropped twice"
  fi
  fail_comment_constraint "github refused $what for $COMMENT_LOGIN" "${details[@]}" \
    "check that $COMMENT_LOGIN has write on $COMMENT_REPO, and that no branch protection limits who may dismiss"$'\n'"$cure"
}

# .what = ask one login to review pull N again
# .why  = a dropped approval asks its approver to look again; a re-ask of a login
#         already asked changes naught, so a rerun is safe
set_one_review_requested() {
  local pr="$1" login="$2" endpoint err rc=0 detail
  endpoint="repos/$COMMENT_REPO/pulls/$pr/requested_reviewers"
  err="$(mktemp)"
  run_gh_as_auth api --method POST "$endpoint" -f "reviewers[]=$login" >/dev/null 2>"$err" || rc=$?
  detail="$(cat "$err")"
  rm -f "$err"
  [[ "$rc" == "0" ]] && return 0
  fail_review_write "the review request of @$login on $COMMENT_REPO#$pr" "$detail" \
    "or a human with write asks @$login to review, on the pull's own page: https://github.com/$COMMENT_REPO/pull/$pr"
}

# .what = dismiss one review on pull N, with a message github shows on it
# .why  = the write and its refusal live beside the reads; the verb never calls gh
set_one_review_dismissed() {
  local pr="$1" id="$2" message="$3" endpoint err rc=0 detail
  endpoint="repos/$COMMENT_REPO/pulls/$pr/reviews/$id/dismissals"
  err="$(mktemp)"
  run_gh_as_auth api --method PUT "$endpoint" -f "message=$message" -f event=DISMISS >/dev/null 2>"$err" || rc=$?
  detail="$(cat "$err")"
  rm -f "$err"
  [[ "$rc" == "0" ]] && return 0
  fail_review_write "the dismissal of review $id on $COMMENT_REPO#$pr" "$detail" \
    "or a human with write dismisses it, on the pull's own page: https://github.com/$COMMENT_REPO/pull/$pr#pullrequestreview-$id"
}

# .what = the status of one review on pull N, as github reads it back
# .why  = an approval counts as dropped only once it reads back DISMISSED
get_one_review_status() {
  local pr="$1" id="$2" out rc=0
  out="$(get_one_gh_resource "repos/$COMMENT_REPO/pulls/$pr/reviews/$id")" || rc=$?
  [[ "$rc" == "0" ]] || return "$rc"
  printf '%s' "$out" | jq -r '.state // ""'
}