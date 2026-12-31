#!/usr/bin/env bash
######################################################################
# .what = drop the approval that stands on a pull: dismiss it on github
#         with the why, and ask its approver to look again
#
# .why  = an approval stands across later pushes (git.release); when a pull
#         grows past what its review agreed, the crew drops the approval
#         itself rather than ship on a review that no longer fits.
#         when to drop one: rule.forbid.approval-retention-beyond-intent
#         what is no cause: rule.forbid.approval-dismissal-without-cause
#
# usage:
#   rhx git.pull.approval.del --why "<what changed>"                # plan
#   rhx git.pull.approval.del --which 69 --why "<what changed>" --mode apply
#   rhx git.pull.approval.del --help                                # every flag
#
# guarantee:
#   - plan by default; apply asks the approver again, dismisses, and reads
#     the review back as DISMISSED before it says so
#   - acts only on a pull this login opened, or one a roster robot opened when
#     a robot acts; a human's pull is refused
#   - a pull with no approval that stands is a no-op, so a rerun changes naught;
#     a reviews read that breaks halts, and never reads as a no-op
#   - a refusal by github names the login, the status, and github's words
######################################################################
set -euo pipefail

SKILL_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=../git.pull/git.pull.operations.sh
source "$SKILL_DIR/../git.pull/git.pull.operations.sh"

SKILL="git.pull.approval.del"
PR=""
WHY=""
WHO=""
REPO_IN=""
AUTH="$AUTH_DEFAULT"
MODE="plan"
OUTPUT="tree"

# .what = print the usage tree: every flag, its default, and an example
# .why  = --help is the one authoritative flag list; the file header names none
help() {
  cat <<'EOF'
usage: git.pull.approval.del --why <what changed> [--which <n>] [--who <login>] [--in <owner/name>] [--mode plan|apply] [--auth as-ehmpath|as-ehmpath-via-keyrack|as-ehmpath-via-ambient|as-human|as-ambient] [--output tree|json]

options:
  --why <text>                 what changed since the review; github shows it on the dismissal (required)
  --which <n>                  the pull request (default: the open pull of the cwd branch)
  --who <login>                drop only this approver's approval (default: every approval that stands)
  --in <owner/name>            the repo (default: the cwd's github origin); a home org only
  --mode plan|apply            plan shows preview, apply dismisses and reads back (default: plan)
  --auth as-ehmpath|as-ehmpath-via-keyrack|as-ehmpath-via-ambient|as-human|as-ambient
                               who dismisses (default: as-ehmpath, then as-human)
                               as-ehmpath              as-ehmpath-via-keyrack, then as-ehmpath-via-ambient
                               as-ehmpath-via-keyrack  keyrack only
                               as-ehmpath-via-ambient  the gh login only (ehmpath email + robot login)
                               as-human                the gh login, only where the git email is not ehmpath
                               as-ambient              the gh login, any identity
  --output tree|json           the output shape (default: tree)
  --help, -h                   show this help

when to drop one:
  weigh what came since against what was already approved. two signs: the changes
  went beyond what was agreed, or a one-way or dirty call was opened that the
  approval did not cover. keep, ask the approver, or drop: each can be right.
  see rule.forbid.approval-retention-beyond-intent
  an ask met in spirit is no cause. see rule.forbid.approval-dismissal-without-cause

example:
  rhx git.pull.approval.del --why "the schema migration landed after the review" --mode apply
EOF
}

# the caller's argv, kept whole: a plan's hint names the exact command
ORIG_ARGS=("$@")

# parse args
while [[ $# -gt 0 ]]; do
  # split --flag=value into two args, so both forms parse one way
  [[ "$1" == --*=* ]] && set -- "${1%%=*}" "${1#*=}" "${@:2}"
  check_flag_has_value "$1" "$#" "${2:-}" "$SKILL" \
    --skill --repo --role --which --why --who --in --auth --mode --output
  case "$1" in
    --skill|--repo|--role) shift 2 ;;
    --) shift ;;
    --which) PR="${2:-}"; shift 2 ;;
    --why) WHY="${2:-}"; shift 2 ;;
    --who) WHO="${2:-}"; shift 2 ;;
    --in) REPO_IN="${2:-}"; shift 2 ;;
    --auth) AUTH="${2:-}"; AUTH_SUPPLIED=true; shift 2 ;;
    --mode) MODE="${2:-}"; shift 2 ;;
    --output) OUTPUT="${2:-}"; shift 2 ;;
    help|--help|-h) help; exit 0 ;;
    *) fail_comment_constraint "unknown arg '$1'" "rhx $SKILL --help" ;;
  esac
done

# validate the input, before any gh call; --output first, so every refusal speaks it
check_output_arg "$OUTPUT"
set_comment_output "$OUTPUT"
check_pr_number "$PR" "$SKILL"
check_auth_arg "$AUTH"
check_mode_arg "$MODE"
is_text_wordless "$WHY" && fail_comment_constraint "--why is required: say what changed since the review; github shows it on the dismissal" \
  "rhx $SKILL --why \"<what changed>\""
[[ -z "$WHO" || "$WHO" =~ ^[A-Za-z0-9][A-Za-z0-9-]*(\[bot\])?$ ]] || fail_comment_constraint "--who must be a github login, got '$WHO'" "drop --who to drop every approval that stands"
set_pull_target "$PR" "$REPO_IN" "$SKILL" "$AUTH"
PR="$COMMENT_PR"

# the message github shows on the dismissal, signed as every robot write is
MESSAGE="$WHY"
[[ "$MESSAGE" == "🐢"* ]] || MESSAGE="🐢 $MESSAGE"

# refuse a pull that is not ours: a human's approvals are its author's to drop
PULL="$(get_one_gh_pull "$PR")" || exit $?
check_pull_by_self "$PULL" "$SKILL" "" "${ORIG_ARGS[@]}"

# the approvals that stand, oldest first; a read that breaks halts, so it never
# reads as "no approval stands" while one does
REVIEWS="$(get_all_gh_resources "repos/$COMMENT_REPO/pulls/$PR/reviews")" || exit $?
rc=0
STANDING="$(as_standing_approvals_from_reviews "$REVIEWS" "$WHO")" || rc=$?
[[ "$rc" == "0" ]] || fail_comment_malfunction "the reviews of $COMMENT_REPO#$PR could not be read as approvals" \
  "cause: the reviews read returned, yet its parse failed (exit $rc); no approval was dropped" \
  "rerun the same command; if it fails again, read the reviews: gh api --method GET repos/$COMMENT_REPO/pulls/$PR/reviews"
APPROVALS=()
[[ -z "$STANDING" ]] || mapfile -t APPROVALS <<<"$STANDING"

# .what = emit the result: the tree, or the json contract
#         { mode, verdict, target, why,
#           approvals: [{ id, login, commit_id, requestable, rerequested, verdict }] }
# .why  = one leaf renders every verdict, so plan, apply, and no-op read alike
RESULTS=()
emit() {
  local verdict="$1" one i last
  if [[ "$OUTPUT" == "json" ]]; then
    jq -n --arg mode "$MODE" --arg verdict "$verdict" --arg target "$COMMENT_REPO#$PR" --arg why "$MESSAGE" \
      --argjson approvals "$(printf '%s\n' "${RESULTS[@]}" | jq -cs '.')" \
      '{ mode: $mode, verdict: $verdict, target: $target, why: $why, approvals: $approvals }'
    return 0
  fi
  print_turtle_header "heres the wave..."
  print_tree_start "$SKILL --mode $MODE"
  echo "   ├─ target: $COMMENT_REPO#$PR"
  print_comment_auth_line
  [[ -z "$WHO" ]] || echo "   ├─ who: @$WHO"
  echo "   ├─ why: $MESSAGE"
  if [[ "${#RESULTS[@]}" -gt 0 ]]; then
    echo "   ├─ approvals"
    last=$((${#RESULTS[@]} - 1))
    for i in "${!RESULTS[@]}"; do
      one="${RESULTS[$i]}"
      local glyph="├─" pad="│  "
      [[ "$i" == "$last" ]] && { glyph="└─"; pad="   "; }
      echo "   │  $glyph $(printf '%s' "$one" | jq -r '"review \(.id) by @\(.login) on \(.commit_id[0:7])"')"
      echo "   │  $pad├─ ask again: $(printf '%s' "$one" | jq -r 'if .requestable then "@" + .login else "no, a bot is never asked" end')"
      echo "   │  $pad└─ $(printf '%s' "$one" | jq -r '.verdict')"
    done
    echo "   │"
  fi
  echo "   └─ verdict: $verdict"
  if [[ "$MODE" == "plan" && "${#RESULTS[@]}" -gt 0 ]]; then
    print_comment_hint "to drop it, apply" "$(as_comment_cmd_in_mode "$SKILL" apply "${ORIG_ARGS[@]}")"
  fi
  return 0
}

# none stands: naught to drop, so a rerun after an apply converges here
if [[ "${#APPROVALS[@]}" == "0" ]]; then
  emit "no approval stands$([[ -n "$WHO" ]] && echo " by @$WHO") — no-op"
  exit 0
fi

# plan: say what would happen, write naught
if [[ "$MODE" == "plan" ]]; then
  for one in "${APPROVALS[@]}"; do
    RESULTS+=("$(printf '%s' "$one" | jq -c '. + { rerequested: false, verdict: "would dismiss (plan)" }')")
  done
  emit "would drop ${#APPROVALS[@]} approval$([[ "${#APPROVALS[@]}" == "1" ]] || echo s) (plan)"
  exit 0
fi

# apply: ask the approver again first, so a failure leaves the approval whole
# and a rerun starts clean; then dismiss, then read it back
for one in "${APPROVALS[@]}"; do
  ID="$(printf '%s' "$one" | jq -r '.id')"
  LOGIN="$(printf '%s' "$one" | jq -r '.login')"
  REREQUESTED=false
  if [[ "$(printf '%s' "$one" | jq -r '.requestable')" == "true" ]]; then
    set_one_review_requested "$PR" "$LOGIN"
    REREQUESTED=true
  fi
  set_one_review_dismissed "$PR" "$ID" "$MESSAGE"

  # an approval is dropped only once github reads it back so
  rc=0
  STATUS="$(get_one_review_status "$PR" "$ID")" || rc=$?
  [[ "$rc" == "0" ]] || exit "$rc"
  [[ "$STATUS" == "DISMISSED" ]] || fail_comment_malfunction "review $ID by @$LOGIN reads back $STATUS after the dismissal" \
    "login: $COMMENT_LOGIN ($COMMENT_AUTH)"$'\n'"status: github accepted the dismissal, yet the review still reads $STATUS" \
    "rerun the same command: del acts only on an approval that still stands, so a rerun is safe"
  RESULTS+=("$(printf '%s' "$one" | jq -c --argjson re "$REREQUESTED" '. + { rerequested: $re, verdict: "dismissed, read back DISMISSED" }')")
done
emit "dropped ${#APPROVALS[@]} approval$([[ "${#APPROVALS[@]}" == "1" ]] || echo s), read back DISMISSED"
