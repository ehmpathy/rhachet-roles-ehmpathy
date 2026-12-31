#!/usr/bin/env bash
######################################################################
# .what = push HEAD to origin, findsert its pr, and watch the pr
#
# .why  = push a commit made earlier; git.commit.set composes it via --push
#
# usage:
#   git.commit.push                  # plan
#   git.commit.push --mode apply     # push
#   git.commit.push --output json    # json, to compose
#   git.commit.push --pr-title-fallback "<title>"   # title when the branch has no commits
#
# guarantee:
#   - pushes only a seaturtle[bot] HEAD, while .meter/git.commit.uses.jsonc
#     holds the commit grant (even at 0 left); a push never ships — a release
#     needs git.release.uses
#   - never pushes to main/master
#   - opens the pr as-ehmpath (keyrack, then the ambient robot login), else
#     as-human (the gh login) where the box is not ehmpath; --auth picks one
#   - a new pr body ends in one seaturtle line; claude and co-author lines stripped
#   - an enrolled clone then watches the pr; a failed watch never fails the push
#   - never decrements uses
#   - plan by default
######################################################################
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$SCRIPT_DIR/output.sh"
source "$SCRIPT_DIR/git.commit.operations.sh"
set_meter_scope commit
source "$SCRIPT_DIR/keyrack.operations.sh"
# .why = the pr body this push opens is signed by the one attribution declaration
# shellcheck source=../git/git.attribution.operations.sh
source "$SCRIPT_DIR/../git/git.attribution.operations.sh"

# robot identity (label for messages; guard accepts any seaturtle identity)
ROBOT_NAME="seaturtle[bot]"

# ensure we're in a git repo
if ! git rev-parse --git-dir > /dev/null 2>&1; then
  emit_both "✋ ConstraintError: not in a git repository"
  exit 2
fi

REPO_ROOT=$(git rev-parse --show-toplevel)
METER_DIR="$REPO_ROOT/.meter"
STATE_FILE="$METER_DIR/git.commit.uses.jsonc"

# parse arguments
MODE="plan"
OUTPUT="tree"
PR_TITLE_FALLBACK=""
DEBUG="false"
AUTH="$AUTH_DEFAULT" # shared default from git.commit.operations.sh

# 🔴 each value arm shifts ONE, then takes a value only if one is really there.
#    a bare `shift 2` (or `"$2"` under `set -u`) crashes raw at exit 1 when the
#    flag is the last arg. a bare flag leaves the value empty, and the
#    validate_enum_arg calls below turn that into a curated constraint at exit 2.
while [[ $# -gt 0 ]]; do
  case $1 in
    --mode)
      shift
      MODE=""
      if [[ $# -gt 0 && "$1" != --* ]]; then
        MODE="$1"
        shift
      fi
      ;;
    --output)
      shift
      OUTPUT=""
      if [[ $# -gt 0 && "$1" != --* ]]; then
        OUTPUT="$1"
        shift
      fi
      ;;
    --auth)
      shift
      AUTH=""
      AUTH_SUPPLIED=true
      if [[ $# -gt 0 && "$1" != --* ]]; then
        AUTH="$1"
        shift
      fi
      ;;
    --pr-title-fallback)
      shift
      if [[ $# -gt 0 && "$1" != --* ]]; then
        PR_TITLE_FALLBACK="$1"
        shift
      fi
      ;;
    --debug)
      DEBUG="true"
      shift
      ;;
    --help|-h)
      echo "usage: git.commit.push [--mode plan|apply] [--auth as-ehmpath|as-ehmpath-via-keyrack|as-ehmpath-via-ambient|as-human|as-ambient] [--output tree|json] [--pr-title-fallback \"...\"] [--debug]"
      echo ""
      echo "options:"
      echo "  --mode plan|apply            plan shows preview, apply executes (default: plan)"
      echo "  --auth <value>               who opens the pr (default: as-ehmpath, then as-human)"
      echo "                               as-ehmpath              as-ehmpath-via-keyrack, then as-ehmpath-via-ambient"
      echo "                               as-ehmpath-via-keyrack  keyrack only"
      echo "                               as-ehmpath-via-ambient  the gh login only (ehmpath email + robot login)"
      echo "                               as-human                the gh login, only where the git email is not ehmpath"
      echo "                               as-ambient              the gh login, any identity"
      echo "  --output tree|json           tree for standalone, json for composition (default: tree)"
      echo "  --pr-title-fallback \"...\"    fallback pr title when no commits on branch yet"
      echo "  --debug                      show verbose debug output"
      echo "  --help, -h                   show this help"
      exit 0
      ;;
    --repo|--role|--skill)
      # rhachet passthrough args - ignore. same shift-one guard as above
      shift
      if [[ $# -gt 0 && "$1" != --* ]]; then
        shift
      fi
      ;;
    --)
      shift
      ;;
    --*)
      emit_usage_refusal --skill git.commit.push --message "unknown option: $1"
      exit 2
      ;;
    *)
      shift
      ;;
  esac
done

# validate the enum-valued flags (each errors to both streams + exit 2 via the
# shared guard in output.sh, so their text cannot drift from set.sh's copies)
validate_enum_arg "$MODE" "--mode" "" plan apply
validate_enum_arg "$OUTPUT" "--output" "" tree json
validate_enum_arg "$AUTH" "--auth" "" "${AUTH_VALID_VALUES[@]}"

# human-readable label for the pr-open auth source (shared with git.commit.set
# so the composed success tree names the same credential — see get_auth_who_label)
AUTH_WHO=$(get_auth_who_label auth="$AUTH")

# the --auth value that acts under the gh login here: a fix line names it, so it
# never names as-human on an ehmpath box, where as-human refuses
GH_LOGIN_AUTH=$(get_gh_login_auth_for_box)

# each spot's miss, set only where the default walk missed and fell to as-human
AUTH_FALL_MISSES=""
GH_LOGIN_LABEL="open the pr with the human's github login"
[[ "$GH_LOGIN_AUTH" == "as-ambient" ]] && GH_LOGIN_LABEL="open the pr with this box's gh login, on purpose"

######################################################################
# emit_error: emit an error in the chosen output format
# note: errors go to both stdout and stderr per skill output streams brief
#
# usage: emit_error class=constraint|malfunction message="..."
#
# .why the class = the tree header names who must act
#        (rule.require.qualified-error-headers); it follows the exit code the
#        caller uses next — constraint for 2, malfunction for 1.
######################################################################
emit_error() {
  local class="" message="" arg
  for arg in "$@"; do
    case "$arg" in
      class=*) class="${arg#class=}" ;;
      message=*) message="${arg#message=}" ;;
      *) emit_both "💥 MalfunctionError: ${FUNCNAME[0]} got an unknown arg: ${arg%%=*}"; exit 1 ;;
    esac
  done
  # default to the tree format; the json branch overrides it (no else — the
  # emit-to-both-streams tail is shared, so keep one linear path)
  local output
  output=$(print_turtle_header "bummer dude..."
    print_tree_start "git.commit.push"
    if [[ "$class" == "malfunction" ]]; then
      print_tree_malfunction "$message"
    fi
    if [[ "$class" != "malfunction" ]]; then
      print_tree_constraint "$message"
    fi)
  if [[ "$OUTPUT" == "json" ]]; then
    output=$(printf '{"status":"error","error":"%s"}\n' "$(escape_json_string "$message")")
  fi
  # output to both stdout and stderr
  echo "$output"
  echo "$output" >&2
}

######################################################################
# helper (pure transformer): order the two pr-open fixes by --auth
# .what = given the mode-specific fix (label + cmd), return the ordered pair
#         of fixes as four tab-separated fields:
#         prefer_label \t prefer_cmd \t alt_label \t alt_cmd
# .why  = the order is a pure decision (a function of auth), separable from the
#         guide's i/o. as a transformer it lets emit_pr_open_guide read as a
#         straight compose of print_* calls (rule.forbid.decode-friction-in-orchestrators).
# .note = keyrack leads by default (the vision's preferred bias); under as-human
#         the caller already opted out of keyrack, so the mode fix leads and
#         keyrack becomes the "instead" alternative.
# .note = the keyrack fix follows keyrack's status: a locked key needs an
#         unlock; an absent key cannot be unlocked, so a human fills it first,
#         then the unlock. each fix carries a `then` command, `-` when none.
# .note = fields split on \x1f, not a tab: a tab is IFS whitespace, so `read`
#         would fold an empty field into its neighbor
# args = fix2_label, fix2_cmd
# returns: prefer_label prefer_cmd prefer_then alt_label alt_cmd alt_then, \x1f-split
######################################################################
get_ordered_pr_fixes() {
  local fix2_label="$1" fix2_cmd="$2" sep=$'\x1f'
  local keyrack_label="unlock the ehmpath keyrack, so the seaturtle can open the pr"
  # name the specific key (rule.require.narrow-keyrack-unlocks): a bare unlock
  # would prompt for every declared key (e.g. aws sso), so scope the hint to the
  # one github token this path needs.
  local keyrack_cmd="rhx keyrack unlock --owner ehmpath --env prep --key EHMPATHY_SEATURTLE_GITHUB_TOKEN"
  local keyrack_then="-"

  # an absent key: a human fills it, then the unlock (an unlock alone is a dead end)
  if [[ "${KEYRACK_TOKEN_STATUS:-}" == "absent" ]]; then
    keyrack_label="a human fills the absent ehmpath keyrack token, then unlocks it, so the seaturtle can open the pr"
    keyrack_then="$keyrack_cmd"
    keyrack_cmd="rhx keyrack fill --owner ehmpath --env prep --key EHMPATHY_SEATURTLE_GITHUB_TOKEN"
  fi

  # a token github refuses is stale: an unlock cannot help, only a new token can
  if [[ "${GH_PR_TOKEN_MISS:-}" == *"github refused the token"* ]]; then
    keyrack_label="a human sets a keyrack token github accepts, so the seaturtle can open the pr"
    keyrack_cmd="rhx keyrack fill --owner ehmpath --env prep --key EHMPATHY_SEATURTLE_GITHUB_TOKEN --refresh"
    keyrack_then="-"
  fi

  # github could not be asked: the token is granted, so no unlock or fill helps;
  # the same command, after a pause, asks again
  if [[ "${GH_PR_TOKEN_MISS:-}" == *"github could not be asked"* ]]; then
    keyrack_label="github could not be asked; wait a minute, then run the same command again"
    keyrack_cmd="$(get_pr_open_rerun_cmd)"
    keyrack_then="-"
  fi

  # via-ambient never read keyrack, so its first fix is to read keyrack instead
  if [[ "$AUTH" == "as-ehmpath-via-ambient" ]]; then
    keyrack_label="open the pr with the ehmpath keyrack token instead"
    keyrack_cmd="rhx git.commit.push --mode apply --auth as-ehmpath-via-keyrack"
    keyrack_then="-"
  fi

  # under a gh-login value the caller already opted out of keyrack, so the mode
  # fix leads (the final newline lets the caller's `read` return 0 under set -e)
  if is_gh_login_auth "$AUTH"; then
    printf '%s\n' "${fix2_label}${sep}${fix2_cmd}${sep}-${sep}${keyrack_label} instead${sep}${keyrack_cmd}${sep}${keyrack_then}"
    return
  fi

  # otherwise keyrack (the preferred default) leads and the mode fix is the alt
  printf '%s\n' "${keyrack_label}${sep}${keyrack_cmd}${sep}${keyrack_then}${sep}${fix2_label}${sep}${fix2_cmd}${sep}-"
}

######################################################################
# helper (pure transformer): the ambient-spot fix, when one can pay
# .what = a third fix as `label \x1f cmd`, or empty when none can pay
# .why  = a fix that can never pay is not named: a box with a human git email
#         is never helped by a gh login, and a spot that was read and found
#         empty is helped by a login. a via-keyrack miss never read the ambient
#         spot, so the default walk is its other path.
# usage: get_ambient_pr_fix auth=<value> misses=<spot miss lines>
######################################################################
get_ambient_pr_fix() {
  local auth="" misses="" arg sep=$'\x1f'
  for arg in "$@"; do
    case "$arg" in
      auth=*) auth="${arg#auth=}" ;;
      misses=*) misses="${arg#misses=}" ;;
      *) emit_both "💥 MalfunctionError: ${FUNCNAME[0]} got an unknown arg: ${arg%%=*}"; exit 1 ;;
    esac
  done

  # an explicit via-keyrack never read the ambient spot; the default walk reads it
  if [[ "$auth" == "as-ehmpath-via-keyrack" ]]; then
    printf '%s\n' "let the ambient gh login open the pr, if it is an ehmpath robot login${sep}rhx git.commit.push --mode apply --auth as-ehmpath"
    return
  fi

  # an ambient spot read and found with no login is fixed by a login
  if ! is_gh_login_auth "$auth" && [[ "$misses" == *"gh has no login"* ]]; then
    printf '%s\n' "log the ehmpath robot token into gh, so the ambient spot can open the pr${sep}gh auth login --with-token"
    return
  fi
  true
}

######################################################################
# helper (pure transformer): the same pr-open command, to run again
# .what = git.commit.push --mode apply, with --auth only where the caller gave it
# .why  = where github could not be asked, the fix is the same command after a
#         pause; one home keeps the tree and json fixes alike
######################################################################
get_pr_open_rerun_cmd() {
  local cmd="rhx git.commit.push --mode apply"
  [[ "$AUTH_SUPPLIED" == "true" ]] && cmd="$cmd --auth $AUTH"
  printf '%s\n' "$cmd"
}

######################################################################
# helper (pure transformer): the json error of a pr-open token miss
# .what = one concise, machine-safe line: what missed, and the retry command
# .why  = the message is a function of auth x keyrack status, so a named
#         transformer declares that decision once, beside get_ordered_pr_fixes
# .note = the commit is already pushed, so the idempotent retry is
#         git.commit.push (git.commit.set would fail fast on the empty stage)
# .note = an absent key cannot be unlocked; only a human fill helps, and via-
#         ambient never read keyrack, so its other path is the keyrack spot itself
# .note = github could not be asked: the token is granted, so the retry is the
#         same command after a pause; a refused token needs a human refill
# usage: get_pr_open_json_error auth=<value> status=<keyrack status or empty> [misses=<spot lines>]
######################################################################
get_pr_open_json_error() {
  local auth="" status="" misses="" arg
  for arg in "$@"; do
    case "$arg" in
      auth=*) auth="${arg#auth=}" ;;
      status=*) status="${arg#status=}" ;;
      misses=*) misses="${arg#misses=}" ;;
      *) emit_both "💥 MalfunctionError: ${FUNCNAME[0]} got an unknown arg: ${arg%%=*}"; exit 1 ;;
    esac
  done
  local retry="rhx git.commit.push --mode apply"

  local subject="--auth $auth"
  [[ "$AUTH_SUPPLIED" != "true" ]] && subject="the default auth (no --auth)"

  if [[ "$misses" == *"github could not be asked"* ]]; then
    printf '%s\n' "$subject found no ehmpath token, github could not be asked — retry: $(get_pr_open_rerun_cmd), after a pause"
    return
  fi
  if [[ "$misses" == *"github refused the token"* ]]; then
    printf '%s\n' "$subject found no ehmpath token, github refused the keyrack token — retry: $retry --auth $GH_LOGIN_AUTH (or a human refills the keyrack token)"
    return
  fi

  if [[ "$auth" == "as-ehmpath-via-ambient" ]]; then
    printf '%s\n' "$subject found no ehmpath token — retry: $retry --auth as-ehmpath-via-keyrack (or --auth $GH_LOGIN_AUTH)"
    return
  fi
  if [[ "$status" == "absent" ]]; then
    printf '%s\n' "$subject found no ehmpath token, keyrack token absent — retry: $retry --auth $GH_LOGIN_AUTH (or a human fills the keyrack token)"
    return
  fi
  printf '%s\n' "$subject found no ehmpath token — retry: $retry --auth $GH_LOGIN_AUTH (or unlock keyrack)"
}

######################################################################
# helper: guide the caller when the pr-open step lacks a usable credential
# .what = emit a pr-open guide (both streams) and exit 2 — the commit is
#         already pushed; only the pr-open needs auth, so name the fix and let
#         the caller act, never a dead end.
# .why  = both pr-open failure modes share one shape: the ehmpath keyrack token
#         is absent, or no gh credential is usable at all. each names two fixes
#         (unlock keyrack, or the mode-specific second fix). one helper holds
#         that shared line and the both-streams + json/tree + exit-2 path unified,
#         so a copy cannot diverge (rule.prefer.wet-over-dry, 3rd use).
# .note = the fix order is decided by the pure get_ordered_pr_fixes transformer;
#         the fix2 label is passed bare — this helper renders it as numbered fix
#         #1 or #2 (the "or" prefix rides #2) per that order.
# usage: emit_pr_open_guide error_line="..." fix2_label="..." fix2_cmd="..." \
#          json_error="..." [detail="..."]
######################################################################
emit_pr_open_guide() {
  local error_line="" spot_lines="" fix2_label="" fix2_cmd="" json_error="" detail="" arg
  for arg in "$@"; do
    case "$arg" in
      error_line=*) error_line="${arg#error_line=}" ;;
      spot_lines=*) spot_lines="${arg#spot_lines=}" ;;
      fix2_label=*) fix2_label="${arg#fix2_label=}" ;;
      fix2_cmd=*) fix2_cmd="${arg#fix2_cmd=}" ;;
      json_error=*) json_error="${arg#json_error=}" ;;
      detail=*) detail="${arg#detail=}" ;;
      *) emit_both "💥 MalfunctionError: ${FUNCNAME[0]} got an unknown arg: ${arg%%=*}"; exit 1 ;;
    esac
  done

  # order the two fixes (pure decision, delegated to the transformer)
  # captured first, so a read of an empty return cannot abort under set -e
  local prefer_label prefer_cmd prefer_then alt_label alt_cmd alt_then ordered_fixes
  ordered_fixes=$(get_ordered_pr_fixes "$fix2_label" "$fix2_cmd")
  IFS=$'\x1f' read -r prefer_label prefer_cmd prefer_then alt_label alt_cmd alt_then \
    <<< "$ordered_fixes"

  # a third fix, when the ambient spot can pay (decided by its own transformer)
  local ambient_fix ambient_label="" ambient_cmd=""
  ambient_fix=$(get_ambient_pr_fix auth="$AUTH" misses="$spot_lines")
  [[ -n "$ambient_fix" ]] && IFS=$'\x1f' read -r ambient_label ambient_cmd <<< "$ambient_fix"

  # render as a tree guide: a generic header, the specific cause on the
  # constraint line, then a 🥥 block that names both fixes in its affordance
  # and closes on their two commands — the preferred one first
  # "either" frames exactly two fixes; a third fix reads "one of"
  local choice_word="either"
  [[ -n "$ambient_label" ]] && choice_word="one of"

  local guide
  guide=$(
    print_turtle_header "bummer dude..."
    print_tree_start "git.commit.push"
    # each token spot read and missed, one line apiece, above the constraint
    if [[ -n "$spot_lines" ]]; then
      while IFS= read -r spot_line; do
        echo "   ├─ ${spot_line}"
      done <<< "$spot_lines"
    fi
    print_tree_constraint "$error_line"
    echo ""
    echo "🥥 your commit is pushed; to open its pr, ${choice_word}:"
    echo "   ├─ 1. ${prefer_label}:"
    echo "   │     \$ ${prefer_cmd}"
    [[ "$prefer_then" != "-" ]] && echo "   │     \$ ${prefer_then}"
    echo "   │"
    # the alt closes the tree, unless an ambient fix can pay and closes it
    local alt_glyph="└─" alt_pad="    "
    [[ -n "$ambient_label" ]] && { alt_glyph="├─"; alt_pad="│   "; }
    echo "   ${alt_glyph} 2. or ${alt_label}:"
    echo "   ${alt_pad}  \$ ${alt_cmd}"
    [[ "$alt_then" != "-" ]] && echo "   ${alt_pad}  \$ ${alt_then}"
    if [[ -n "$ambient_label" ]]; then
      echo "   │"
      echo "   └─ 3. or ${ambient_label}:"
      echo "         \$ ${ambient_cmd}"
    fi
    true
  )
  # the human-readable guide always rides stderr; stdout carries the
  # mode-appropriate failure — a json error object in json mode (machine-safe
  # for a composer), the prose guide in tree mode (rule.require.skill-output-streams)
  echo "$guide" >&2
  # blank line before the cause: detail so the raw diagnostic reads as its own
  # paragraph — uniform with the push/commit failure paths and the blank-line
  # paragraph convention used throughout these trees (rule.forbid.snapshot-visual-blemishes)
  [[ -n "$detail" ]] && { echo "" >&2; echo "$detail" >&2; }
  # json mode short-circuits to a machine-safe error; tree mode is the linear
  # default that follows (no else — one path each, early-return the json case)
  if [[ "$OUTPUT" == "json" ]]; then
    printf '{"status":"error","error":"%s"}\n' "$(escape_json_string "$json_error")"
    exit 2  # caller must act: unlock keyrack, or the mode-specific second fix
  fi
  echo "$guide"
  exit 2  # caller must act: unlock keyrack, or the mode-specific second fix
}

######################################################################
# GUARDS
######################################################################

# guard: as-human acts under the gh login only where the box is not ehmpath, so
# the human label never covers a robot send. it fires before the push, since
# the value is wrong on this box whatever the push would find
AUTH_HUMAN_REFUSAL=""
[[ "$AUTH" == "as-human" ]] && AUTH_HUMAN_REFUSAL=$(get_human_auth_refusal)
if [[ -n "$AUTH_HUMAN_REFUSAL" ]]; then
  if [[ "$OUTPUT" == "json" ]]; then
    emit_error class=constraint message="$AUTH_HUMAN_REFUSAL"
    exit 2
  fi
  emit_both "$(
    print_turtle_header "bummer dude..."
    print_tree_start "git.commit.push"
    print_tree_constraint "$AUTH_HUMAN_REFUSAL"
    print_coconut_hint "$AUTH_HUMAN_REFUSAL_HINT" \
      "rhx git.commit.push --mode $MODE --auth as-ambient"
  )"
  exit 2
fi

# guard: global blocker must not be active
if ! check_global_blocker; then
  # the class and the exit both follow `_CORRUPT`, as in git.commit.set: a
  # damaged file is a malfunction (1), a human-set block a constraint (2)
  GLOBAL_BLOCK_CLASS="constraint"
  if [[ "$GLOBAL_BLOCK_CORRUPT" == "true" ]]; then
    GLOBAL_BLOCK_CLASS="malfunction"
  fi
  emit_error class="$GLOBAL_BLOCK_CLASS" message="$GLOBAL_BLOCK_REASON"
  if [[ "$OUTPUT" == "tree" && "$GLOBAL_BLOCK_CORRUPT" != "true" ]]; then
    print_coconut_hint "a human set the global blocker; ask them to lift it" \
      "git.commit.uses allow --global"
  fi
  if [[ "$OUTPUT" == "tree" && "$GLOBAL_BLOCK_CORRUPT" == "true" ]]; then
    print_global_corrupt_note
  fi
  if [[ "$GLOBAL_BLOCK_CORRUPT" == "true" ]]; then
    exit 1  # malfunction — the file is damaged, not the caller's input
  fi
  exit 2
fi

# guard: org blocker must not be active
if ! check_org_blocker; then
  # the class and the exit (below) both follow `_CORRUPT`: a damaged file is
  # a malfunction (1), a human-set block a constraint (2) — as in git.commit.set
  ORG_BLOCK_CLASS="constraint"
  if [[ "$ORG_BLOCK_CORRUPT" == "true" ]]; then
    ORG_BLOCK_CLASS="malfunction"
  fi
  emit_error class="$ORG_BLOCK_CLASS" message="$ORG_BLOCK_REASON"
  if [[ "$OUTPUT" == "tree" ]]; then
    # different guidance based on error type
    if [[ "$ORG_BLOCK_REASON" == *"keyrack.yml not found"* ]]; then
      # output to both stdout and stderr per skill output streams brief
      KEYRACK_HINT=$(
        print_coconut_hint "ask a human to name the org in .agent/keyrack.yml, or to add the ehmpath keyrack so ehmpaths can unlock their own keys" \
          "echo 'org: ehmpathy' > .agent/keyrack.yml" \
          "npx rhachet run --init keyrack.ehmpath"
      )
      echo "$KEYRACK_HINT"
      echo "$KEYRACK_HINT" >&2
    elif [[ "$ORG_BLOCK_CORRUPT" == "true" ]]; then
      # ⚠️ exclusive, as in `git.commit.set`: `allow --org` writes a key INTO
      #    the file, which is no remedy for a file that cannot be parsed to
      #    write into. this arm used to print that instruction anyway — the
      #    same trap `set.sh` already guards against, on the same state
      #    (rule.require.errors-name-the-fix).
      #
      # .why the shared body = the headline is now path-free, since the body
      #    carries the path on every surface that renders this state. without
      #    this call the push arm would name no path at all.
      #
      # .clamp = `[case29b]` in the integration suite. it was measured: with
      #    this branch disabled, 3 of its 5 asserts go red (the path, the trap,
      #    the snapshot) and the two generic ones stay green — so the clamp
      #    grades the REPAIR rather than the refusal around it.
      print_org_corrupt_note
    else
      print_org_blocked_hint
    fi
  fi
  # .why the exit branches on `_CORRUPT` = `git.commit.set` exits 1 on this
  #        SAME state; once the header names the class, an exit 2 beside
  #        `💥 MalfunctionError` would contradict itself. both skills now read
  #        a damaged org meter as a malfunction. clamp: push `[case29b]`.
  if [[ "$ORG_BLOCK_CORRUPT" == "true" ]]; then
    exit 1  # malfunction — the file is damaged, not the caller's input
  fi
  exit 2
fi

# guard: a damaged quota file is refused by name, before any read of it
LOCAL_GRANT_STATUS=0
get_one_commit_local_grant file="$STATE_FILE" || LOCAL_GRANT_STATUS=$?
if [[ "$LOCAL_GRANT_STATUS" -eq 1 ]]; then
  emit_error class=malfunction message="commit quota file corrupt"
  if [[ "$OUTPUT" == "tree" ]]; then
    emit_both "$(print_local_meter_damaged_fix file="${STATE_FILE#"$REPO_ROOT/"}")"
  fi
  exit 1  # malfunction — the file is damaged, not the caller's input
fi

# guard: a push needs a HELD commit grant — granted, even at 0 left. a push
# spends no use; only a sponsor's block / del revokes it (F16)
if [[ "$COMMIT_HELD" != "true" ]]; then
  emit_error class=constraint message="no commit grant held"
  if [[ "$OUTPUT" == "tree" ]]; then
    emit_both "$(print_coconut_hint "a push rides the commit grant; ask your sponsor to grant one" \
      "git.commit.uses set --quant N")"
  fi
  exit 2  # blocked by constraints
fi

# guard: author check (apply mode only — plan mode skips since commit may not exist yet)
if [[ "$MODE" == "apply" ]]; then
  HEAD_AUTHOR=$(git log -1 --format='%an')
  if ! is_one_seaturtle_identity_name "$HEAD_AUTHOR"; then
    emit_error class=constraint message="HEAD commit not authored by $ROBOT_NAME"
    if [[ "$OUTPUT" == "tree" ]]; then
      # dual-stream the fix-hint so the stderr-only path also names the fix, to
      # match the dual-streamed error above (rule.require.errors-name-the-fix +
      # rule.require.skill-output-streams)
      emit_both "$(print_coconut_hint "a push carries only commits made by $ROBOT_NAME; commit through the skill first" \
        "rhx git.commit.set -m @stdin --mode apply")"
    fi
    exit 2  # blocked by constraints
  fi
fi

# guard: cannot push to main/master
CURRENT_BRANCH=$(git rev-parse --abbrev-ref HEAD)
if [[ "$CURRENT_BRANCH" == "main" || "$CURRENT_BRANCH" == "master" ]]; then
  emit_error class=constraint message="cannot push directly to $CURRENT_BRANCH"
  if [[ "$OUTPUT" == "tree" ]]; then
    # the fix-hint rides BOTH streams so a stderr-only consumer still sees the
    # remediation, not just the bare error — emit_error already dual-streams the
    # error line above, so the hint must match or the stderr path reads as a
    # fix-less dead end (rule.require.errors-name-the-fix + skill-output-streams)
    emit_both "$(print_coconut_hint "a push lands on a feature branch; create a feature branch first" \
      "git checkout -b turtle/your-branch-name")"
  fi
  exit 2  # blocked by constraints
fi

######################################################################
# COMPUTE PR TITLE (from first behavioral commit on branch)
######################################################################
# find the first behavioral commit (fix/feat) - this is stable regardless
# of how many cont: commits are added later
BEHAVIORAL_COMMIT_HASH=$(get_first_behavioral_commit_hash)

# extract PR title and body from the behavioral commit
PR_TITLE=""
PR_BODY=""
if [[ -n "$BEHAVIORAL_COMMIT_HASH" && "$BEHAVIORAL_COMMIT_HASH" != "NO_COMMITS" && "$BEHAVIORAL_COMMIT_HASH" != "NO_BASE" && "$BEHAVIORAL_COMMIT_HASH" != "ON_BASE" ]]; then
  PR_TITLE=$(git log -1 --format=%s "$BEHAVIORAL_COMMIT_HASH" 2>/dev/null || echo "")
  # capture the full body first, then cap at 50 lines via `head <<<` — a
  # `git log | head -50` pipe would SIGPIPE git (141) under pipefail on a long body
  PR_BODY_FULL=$(git log -1 --format=%B "$BEHAVIORAL_COMMIT_HASH" 2>/dev/null || echo "")
  PR_BODY=$(head -50 <<< "$PR_BODY_FULL")
fi

# fallback: use provided fallback, or HEAD commit message
if [[ -z "$PR_TITLE" && -n "$PR_TITLE_FALLBACK" ]]; then
  PR_TITLE="$PR_TITLE_FALLBACK"
fi
if [[ -z "$PR_TITLE" ]]; then
  PR_TITLE=$(git log -1 --format=%s 2>/dev/null || echo "")
fi
if [[ -z "$PR_BODY" ]]; then
  PR_BODY=$(git log -1 --format=%B 2>/dev/null || echo "")
fi

PUSH_TARGET="origin/$CURRENT_BRANCH"

######################################################################
# PLAN MODE: show what would happen, then exit
######################################################################
if [[ "$MODE" == "plan" ]]; then
  if [[ "$OUTPUT" == "json" ]]; then
    # escape each value for valid json (backslash, quote, control chars); no echo,
    # so a title that opens with a dash is never read as an echo flag
    printf '{"status":"planned","push_target":"%s","pr_title":"%s","pr_action":"findsert","auth":"%s"}\n' \
      "$(escape_json_string "$PUSH_TARGET")" "$(escape_json_string "$PR_TITLE")" \
      "$(escape_json_string "$AUTH")"
  else
    print_turtle_header "heres the wave..."
    print_tree_start "git.commit.push --mode plan"
    echo "   ├─ push: $PUSH_TARGET"
    echo "   ├─ pr"
    echo "   │  ├─ title: $PR_TITLE"
    echo "   │  ├─ action: findsert"
    echo "   │  └─ opened: $AUTH_WHO"
    echo "   └─ meter"
    echo "      └─ push: held → held (a push spends no use, revokes naught)"
    echo ""
    echo "run with --mode apply to execute"
  fi
  exit 0
fi

######################################################################
# APPLY MODE: execute the push + pr findsert
######################################################################

# push first — the transport uses ambient git creds and never needs the
# keyrack token, so it must not sit behind the pr-open auth. the push runs
# un-gated, so a keyrack outage can never strand a commit locally (see 1.vision).
[[ "$DEBUG" == "true" ]] && echo "[debug] apply mode: push to origin..." >&2

PUSH_EXIT=0
PUSH_OUTPUT=$(git push origin HEAD --force-with-lease 2>&1) || PUSH_EXIT=$?
[[ "$DEBUG" == "true" ]] && echo "[debug] push exit=$PUSH_EXIT" >&2
[[ "$DEBUG" == "true" ]] && echo "[debug] push output: $PUSH_OUTPUT" >&2

if [[ $PUSH_EXIT -ne 0 ]]; then
  # transport failed: the message rides BOTH streams (stdout for a terminal or a
  # stdout-only consumer, stderr for log aggregation) and is json-aware — a push
  # failure is never stdout-silent (rule.require.skill-output-streams).
  # json mode: emit_error carries the json object to both streams.
  if [[ "$OUTPUT" == "json" ]]; then
    emit_error class=malfunction message="git push failed"
    exit 1
  fi

  # tree mode: the raw git output hangs under a `git.output` branch, the same
  # sub.bucket the rebase family renders, so the human sees WHY it failed
  emit_both "$(
    print_turtle_header "bummer dude..."
    print_tree_start "git.commit.push"
    echo "   ├─ 💥 MalfunctionError: git push failed"
    echo "   └─ git.output"
    print_git_output_tree "$PUSH_OUTPUT"
  )"
  exit 1
fi

PUSH_STATUS="$PUSH_TARGET ✓"

# pick the pr-open auth
# - as-human, as-ambient → no token; gh uses its own stored login
# - as-ehmpath*          → walk the token spots the value names (keyrack, then
#                          the ambient gh login, only where it is an ehmpath
#                          robot login), so an ehmpath robot opens the pr
# - no --auth            → as-ehmpath; on a miss of both spots, as-human
GH_PR_TOKEN=""
GH_PR_TOKEN_SPOT=""
if ! is_gh_login_auth "$AUTH"; then
  # reuse a token an upstream git.commit.set already fetched, if it threaded one.
  # a composed --push then performs exactly ONE keyrack fetch and ONE identity
  # resolution shared by the commit author (set.sh) and the pr opener (here), so
  # the two cannot diverge into the "3rd contributor on squash" bug. the
  # PREFETCHED flag means "resolved upstream" even when the value is empty (the
  # upstream fetch failed) — so we reuse an empty result rather than re-fetch a
  # possibly-divergent one. default GH_PR_TOKEN to the threaded value; only fetch
  # when not threaded (a standalone invocation) — single if, no else.
  GH_PR_TOKEN="${SEATURTLE_PR_TOKEN_VALUE:-}"
  GH_PR_TOKEN_SPOT="${SEATURTLE_PR_TOKEN_SPOT:-}"
  GH_PR_TOKEN_MISS="${SEATURTLE_PR_TOKEN_MISS:-}"
  KEYRACK_TOKEN_STATUS="${SEATURTLE_PR_TOKEN_STATUS:-}"
  TOKEN_FETCH_ERR=""
  if [[ "${SEATURTLE_PR_TOKEN_PREFETCHED:-}" != "1" ]]; then
    # standalone: walk the spots via the shared communicator (the same walk
    # git.commit.set uses); it echoes an empty string on a miss, and names each
    # spot's miss in a file for the guide below.
    [[ "$DEBUG" == "true" ]] && echo "[debug] $AUTH: walk token spots via fetch_github_token_by_auth..." >&2
    # capture the fetch's stderr (not /dev/null) so a real failure — network
    # timeout, daemon down, a corrupt keyrack — is surfaced in the guide
    # detail rather than hidden behind a generic message (rule.forbid.failhide)
    TOKEN_FETCH_ERR_FILE=$(mktemp)
    TOKEN_STATUS_FILE=$(mktemp)
    TOKEN_SPOT_FILE=$(mktemp)
    TOKEN_MISS_FILE=$(mktemp)
    # a miss is an empty token plus miss lines; a nonzero exit is the walk itself
    # broken, a malfunction the caller can retry, never a plain "no token"
    walk_rc=0
    GH_PR_TOKEN=$(fetch_github_token_by_auth auth="$AUTH" \
      status_file="$TOKEN_STATUS_FILE" spot_file="$TOKEN_SPOT_FILE" miss_file="$TOKEN_MISS_FILE" \
      2>"$TOKEN_FETCH_ERR_FILE") || walk_rc=$?
    TOKEN_FETCH_ERR=$(cat "$TOKEN_FETCH_ERR_FILE")
    if [[ "$walk_rc" -ne 0 ]]; then
      rm -f "$TOKEN_FETCH_ERR_FILE" "$TOKEN_STATUS_FILE" "$TOKEN_SPOT_FILE" "$TOKEN_MISS_FILE"
      emit_both "💥 MalfunctionError: the token walk broke (exit $walk_rc); the commit is already pushed"
      emit_both "   └─ cause: ${TOKEN_FETCH_ERR:-<none>}"
      exit 1
    fi
    KEYRACK_TOKEN_STATUS=$(cat "$TOKEN_STATUS_FILE")
    GH_PR_TOKEN_SPOT=$(cat "$TOKEN_SPOT_FILE")
    GH_PR_TOKEN_MISS=$(cat "$TOKEN_MISS_FILE")
    rm -f "$TOKEN_FETCH_ERR_FILE" "$TOKEN_STATUS_FILE" "$TOKEN_SPOT_FILE" "$TOKEN_MISS_FILE"

    # strong identity check on a freshly-fetched token: the same graphql-verified
    # assert git.commit.set runs after its fetch (set.sh), recomposed onto this
    # standalone path so the guarantee holds at BOTH fetch sites. the local name
    # check below (:432) only compares a prefix-derived name to HEAD_AUTHOR; it
    # cannot catch a ghs_ token rotated to a DIFFERENT app installation (same
    # prefix, different bot id) — assert_token_identity_in_sync verifies the live
    # bot id via graphql and fails loud on that divergence. the composed path
    # (PREFETCHED=1) already verified once in set.sh, so it skips this branch and
    # pays no redundant round-trip.
    assert_token_identity_in_sync "$GH_PR_TOKEN" skill=git.commit.push || exit 2
  fi

  # no spot paid, under the default → fall to as-human, where the box is not
  # ehmpath. on an ehmpath box as-human would refuse, so the guide below names
  # each spot and the fixes, as-ambient among them
  # the fall keeps each spot's miss, so the output names why the robot did not open it
  if [[ -z "$GH_PR_TOKEN" && "$AUTH_SUPPLIED" != "true" && "$GH_LOGIN_AUTH" == "as-human" ]]; then
    AUTH="as-human"
    AUTH_FALL_MISSES="$GH_PR_TOKEN_MISS"
  fi

  # no spot paid → the commit is already pushed; only the pr-open is
  # blocked. guide the caller to the gh-login fallback instead of a dead end.
  if [[ -z "$GH_PR_TOKEN" && "$AUTH" != "as-human" ]]; then
    # the json error stays concise and deterministic — a machine-safe retry hint,
    # not a place to embed a multi-line keyrack trace
    TOKEN_JSON_ERROR=$(get_pr_open_json_error auth="$AUTH" status="$KEYRACK_TOKEN_STATUS" misses="$GH_PR_TOKEN_MISS")
    # surface the real fetch cause (network timeout, locked keyrack, daemon down)
    # as a stderr detail line in BOTH modes, so the human learns WHY the fetch
    # failed instead of a generic message (rule.forbid.failhide). it rides stderr —
    # the diagnostic channel — so the pretty stdout guide stays clean of the raw
    # trace, and the json stdout stays a concise machine object.
    TOKEN_CAUSE=""
    [[ -n "$TOKEN_FETCH_ERR" ]] && TOKEN_CAUSE="cause: $TOKEN_FETCH_ERR"
    TOKEN_MISS_SUBJECT="--auth $AUTH"
    [[ "$AUTH_SUPPLIED" != "true" ]] && TOKEN_MISS_SUBJECT="the default auth (no --auth)"
    emit_pr_open_guide \
      error_line="$TOKEN_MISS_SUBJECT found no ehmpath token" \
      spot_lines="$GH_PR_TOKEN_MISS" \
      fix2_label="$GH_LOGIN_LABEL" \
      fix2_cmd="rhx git.commit.push --mode apply --auth $GH_LOGIN_AUTH" \
      json_error="$TOKEN_JSON_ERROR" \
      detail="$TOKEN_CAUSE"
  fi

  # a token threaded with no spot came from a caller that reads keyrack alone
  [[ -n "$GH_PR_TOKEN" && -z "$GH_PR_TOKEN_SPOT" ]] && GH_PR_TOKEN_SPOT="keyrack"

  # the opener label names the spot that paid
  AUTH_WHO=$(get_auth_who_label auth="$AUTH" spot="$GH_PR_TOKEN_SPOT")

  # identity-sync guard: the fetched token must imply the SAME seaturtle identity
  # that HEAD was already committed under. github sets the squash author to the pr
  # opener, so if this token opens the pr under a different bot than the commit's
  # author, the squash shows a 3rd contributor (v2026_06_26.fix-seatur-contributor).
  # a composed --push threads set.sh's token, so its identity matches by
  # construction; but a STANDALONE as-ehmpath retry (the fix the guide names) can
  # fetch a token whose kind differs from the one at commit time (rotation,
  # pat↔app swap, or a keyrack-fallback commit later pushed once keyrack recovers).
  # fail loud on a proven divergence rather than silently open a mismatched pr.
  # only in apply mode, where HEAD_AUTHOR is set and a real commit exists.
  if [[ "$MODE" == "apply" && -n "$GH_PR_TOKEN" ]]; then
    IFS=$'\t' read -r PR_OPENER_NAME _ < <(get_one_seaturtle_identity "$GH_PR_TOKEN")
    if [[ "$PR_OPENER_NAME" != "$HEAD_AUTHOR" ]]; then
      # json mode: the machine object alone
      if [[ "$OUTPUT" == "json" ]]; then
        emit_error class=constraint message="pr-open identity out of sync with the commit author"
        exit 2  # caller must fix: identities diverged
      fi
      # tree mode: the facts as leaves, the fix as a coconut, on both streams
      emit_both "$(
        print_turtle_header "bummer dude..."
        print_tree_start "git.commit.push"
        echo "   ├─ authored by: $HEAD_AUTHOR"
        echo "   ├─ pr opener: $PR_OPENER_NAME"
        echo "   ├─ why: a pr opened now would show a 3rd contributor on squash"
        print_tree_constraint "pr-open identity out of sync with the commit author"
        print_coconut_hint "the commit is already pushed; ${GH_LOGIN_LABEL} instead" \
          "rhx git.commit.push --mode apply --auth $GH_LOGIN_AUTH"
      )"
      exit 2  # caller must fix: identities diverged
    fi
  fi
fi

# .what = run gh for a pr op with the pr-open auth resolved above
# .why  = as-ehmpath supplies the ehmpath keyrack token via GH_TOKEN; as-human
#         strips any ambient GH_TOKEN/GITHUB_TOKEN so it opens the pr strictly
#         under the human's `gh auth login` session — never an inherited token
#         (a ci runner or the shell may export one, possibly the very expired
#         credential the fallback exists to escape). mirrors git.release.sh's
#         `unset GITHUB_TOKEN` intent. one wrapper keeps both pr-op call sites
#         (list, create) on a single auth path.
run_gh() {
  # as-human (no token): strip any ambient GH_TOKEN/GITHUB_TOKEN and run
  if [[ -z "$GH_PR_TOKEN" ]]; then
    env -u GH_TOKEN -u GITHUB_TOKEN gh "$@"
    return
  fi

  # as-ehmpath: supply the ehmpath keyrack token as GH_TOKEN
  GH_TOKEN="$GH_PR_TOKEN" gh "$@"
}

# .what = guide the caller when the pr-open credential is unusable under both modes
# .why  = the vision requires: when both the ehmpath keyrack token AND the human
#         gh login are unavailable, fail loud with two named fixes (unlock keyrack,
#         or gh auth login) — never a bare gh stack trace. the guide states both,
#         so it is correct whichever mode failed. the commit is already pushed;
#         only the pr-open is on hold.
# usage: emit_gh_auth_guide gh_output="$PR_LIST_OUTPUT"
emit_gh_auth_guide() {
  local gh_output="" arg
  for arg in "$@"; do
    case "$arg" in
      gh_output=*) gh_output="${arg#gh_output=}" ;;
      *) emit_both "💥 MalfunctionError: ${FUNCNAME[0]} got an unknown arg: ${arg%%=*}"; exit 1 ;;
    esac
  done

  # label the raw gh output as the cause, to match the keyrack path's
  # `cause: $TOKEN_FETCH_ERR` — so the guide's diagnostic reads as an intentional
  # annotation, not leaked gh noise (consistent across both pr-open guide sites)
  local cause=""
  [[ -n "$gh_output" ]] && cause="cause: $gh_output"
  emit_pr_open_guide \
    error_line="no usable gh credential to open the pr" \
    fix2_label="log in the human's github, so the as-human fallback works" \
    fix2_cmd="gh auth login" \
    json_error="pr-open credential unusable — unlock keyrack or run gh auth login" \
    detail="$cause"
}

######################################################################
# .what = is this value a bare pr number?
# .why  = only bare digits name a pr; aught else is an unread value
######################################################################
is_pr_number() {
  [[ "$1" =~ ^[0-9]+$ ]]
}

# findsert draft pr
[[ "$DEBUG" == "true" ]] && echo "[debug] findsert pr for branch $CURRENT_BRANCH..." >&2

PR_STATUS=""
# the cause behind a failed pr status: a child branch in the tree, joined in json
PR_CAUSE=""
PR_LIST_OUTPUT=""
PR_LIST_EXIT=0
# .why = stdout is the value, stderr apart: gh writes hints to stderr even on
#        exit 0, and a hint merged into the value garbles the pr number
PR_GH_ERR_FILE="$(mktemp)"
# an abort under set -e between here and the last rm still removes the file
trap 'rm -f "$PR_GH_ERR_FILE"' EXIT
PR_LIST_OUTPUT=$(run_gh pr list --head "$CURRENT_BRANCH" --json number --jq '.[0].number' 2>"$PR_GH_ERR_FILE") || PR_LIST_EXIT=$?
PR_LIST_ERR="$(cat "$PR_GH_ERR_FILE")"
[[ "$DEBUG" == "true" ]] && echo "[debug] pr list exit=$PR_LIST_EXIT, output: '$PR_LIST_OUTPUT', stderr: '$PR_LIST_ERR'" >&2

# the earliest signal of an unusable pr-open credential: guide now, before a
# doomed create attempt, when the list failed for lack of auth (both modes)
if [[ $PR_LIST_EXIT -ne 0 ]] && is_gh_auth_failure "$PR_LIST_ERR"; then
  rm -f "$PR_GH_ERR_FILE" # the guide exits; its text is already read
  emit_gh_auth_guide gh_output="$PR_LIST_ERR"
fi

# PR_OK decomposes the pr-open outcome from the git-push transport: the push
# can succeed while the pr-open fails (branch protection, rate limit). without
# this split a failed pr-open would ride the push's success and exit 0, so a
# chained caller (`... --push && rhx git.release`) would believe a pr exists.
PR_OK=true
# a failed pr create exits 2, whatever its cause; an unread find (a failed list
# or a value that is no pr number) is a malfunction, exit 1
PR_FAIL_EXIT=2

# found: only a bare pr number is a pr; "null" or empty means none
PR_FOUND=""
PR_FIND_UNREAD=false
if [[ $PR_LIST_EXIT -eq 0 && -n "$PR_LIST_OUTPUT" && "$PR_LIST_OUTPUT" != "null" ]]; then
  PR_FOUND="$PR_LIST_OUTPUT"
fi

# unread: a failed list (not auth, which guided above) is no answer, so it never
# reads as "no pr" and never leads to a create over a pr that may exist
if [[ $PR_LIST_EXIT -ne 0 ]]; then
  PR_LIST_CAUSE=$(as_value_excerpt "$(as_gh_stderr_cause "${PR_LIST_ERR:-gh exited $PR_LIST_EXIT with no stderr}")" 200)
  PR_STATUS="💥 MalfunctionError: could not list the prs for this branch"
  PR_CAUSE="$PR_LIST_CAUSE"
  PR_FIND_UNREAD=true
  PR_OK=false
  PR_FAIL_EXIT=1
fi

# unread: a value that is not a bare pr number fails loud, never passed on as a pr.
# no create follows, since a pr may already exist behind the unread value
if [[ -n "$PR_FOUND" ]] && ! is_pr_number "$PR_FOUND"; then
  PR_STATUS="💥 MalfunctionError: could not read the pr number gh printed"
  PR_CAUSE="gh printed: $(as_value_excerpt "$PR_FOUND")"
  PR_FIND_UNREAD=true
  PR_FOUND=""
  PR_OK=false
  PR_FAIL_EXIT=1
fi
[[ "$DEBUG" == "true" ]] && echo "[debug] pr found: '$PR_FOUND'" >&2

# found: record the extant pr (guard-clause, no else)
if [[ -n "$PR_FOUND" ]]; then
  PR_STATUS="pr #$PR_FOUND (found)"
fi

# create: only when no pr was found and the find was read (guarded on the
# negated condition — no else, so the narrative stays linear per rule.forbid.else-branches)
if [[ -z "$PR_FOUND" && "$PR_FIND_UNREAD" == false ]]; then
  # strip foreign attribution, then sign once (git/git.attribution.operations.sh)
  PR_BODY_FULL=$(as_pr_body_attributed "$PR_BODY")
  [[ "$DEBUG" == "true" ]] && echo "[debug] pr create as $AUTH (token len=${#GH_PR_TOKEN})" >&2
  PR_CREATE_OUTPUT=""
  PR_CREATE_EXIT=0
  PR_CREATE_OUTPUT=$(run_gh pr create \
    --title "$PR_TITLE" \
    --body "$PR_BODY_FULL" \
    2>"$PR_GH_ERR_FILE") || PR_CREATE_EXIT=$?
  PR_CREATE_ERR="$(cat "$PR_GH_ERR_FILE")"
  [[ "$DEBUG" == "true" ]] && echo "[debug] pr create exit=$PR_CREATE_EXIT" >&2
  [[ "$DEBUG" == "true" ]] && echo "[debug] pr create output: $PR_CREATE_OUTPUT, stderr: $PR_CREATE_ERR" >&2

  if [[ $PR_CREATE_EXIT -eq 0 ]]; then
    NEW_PR=$(echo "$PR_CREATE_OUTPUT" | grep -oE '[0-9]+$' || echo "")
    if [[ -n "$NEW_PR" ]]; then
      PR_STATUS="pr #$NEW_PR (created)"
    else
      PR_STATUS="pr created (url: $PR_CREATE_OUTPUT)"
    fi
  else
    # an auth failure here means the credential is unusable under this mode —
    # guide to the two fixes rather than surface a bare gh error as pr status
    if is_gh_auth_failure "$PR_CREATE_ERR"; then
      rm -f "$PR_GH_ERR_FILE" # the guide exits; its text is already read
      emit_gh_auth_guide gh_output="$PR_CREATE_ERR"
    fi
    # a non-auth pr-create failure (branch protection, rate limit, no commits)
    # is a caller-must-fix constraint — record it so the output path reports the
    # failure and exits non-zero rather than hide it under the push success
    PR_STATUS="pr creation failed"
    PR_CAUSE=$(as_value_excerpt "$(as_gh_stderr_cause "${PR_CREATE_ERR:-gh exited $PR_CREATE_EXIT with no stderr}")" 200)
    PR_OK=false
  fi
fi
rm -f "$PR_GH_ERR_FILE"

# the pr field decomposes the pr-open outcome (ok|error) from the push status,
# so a caller can tell a failed pr-open apart from a successful one even though
# the git push itself succeeded in both
PR_RESULT="ok"
[[ "$PR_OK" == false ]] && PR_RESULT="error"

# .what = the push tree's `watch:` clause, from git.pull.watch.set's json reply
# .why  = the push reads one named status; the error class, glyph, and rerun live here once
# usage: as_push_watch_status <json reply> <exit code> <pr> <last stderr line>
# .note = a reply with no json (a crash before set could speak) falls back to its last
#         stderr line, so the real cause is never lost
as_push_watch_status() {
  local out="$1" code="$2" pr="$3" err="$4" line class message glyph
  line="$(printf '%s' "$out" | jq -r '.line // empty' 2>/dev/null || echo "")"
  [[ "$code" -eq 0 && -n "$line" ]] && { echo "$line"; return 0; }
  class="$(printf '%s' "$out" | jq -r '.error.class // empty' 2>/dev/null || echo "")"
  message="$(printf '%s' "$out" | jq -r '.error.message // empty' 2>/dev/null || echo "")"
  # no class in the reply: exit 2 is a constraint by the family's exit code contract
  [[ -n "$class" ]] || class="$([[ "$code" -eq 2 ]] && echo ConstraintError || echo MalfunctionError)"
  glyph="💥"
  [[ "$class" == "ConstraintError" ]] && glyph="✋"
  [[ -n "$message" ]] || message="the watch said naught (exit $code)${err:+; stderr: $err}"
  echo "$glyph $class: $message; rerun: rhx git.pull.watch set --which $pr --mode apply"
}

# .what = the last line of a file with text on it; empty when none
# .why  = a failed watch's cause is the last line it wrote to stderr
as_push_last_text_line_of_file() {
  grep -v '^[[:space:]]*$' "$1" | tail -n 1 || true
}

# .what = set the watch of one pr, and say how it went, as one line
# .why  = the peer call, its stderr capture, and its exit read live here, so the
#         orchestrator reads one sentence: find out how the watch went
get_push_watch_status() {
  local pr="$1" out="" code=0 err_file err_tail
  err_file="$(mktemp)"
  out=$(bash "$SCRIPT_DIR/../git.pull.watch/git.pull.watch.set.sh" \
    --which "$pr" --mode apply --output json 2>"$err_file") || code=$?
  err_tail="$(as_push_last_text_line_of_file "$err_file")"
  rm -f "$err_file"
  as_push_watch_status "$out" "$code" "$pr" "$err_tail"
}

# watch the pr: an enrolled clone is alerted of its ci, comments, and approval
# .note = a watch that fails never fails the push; its line names why
PR_NUMBER="${PR_FOUND:-${NEW_PR:-}}"
WATCH_STATUS=""
if [[ -n "$PR_NUMBER" && -z "${RHACHET_CLONE_SERIAL:-}" ]]; then
  WATCH_STATUS="skipped (not an enrolled clone)"
fi
if [[ -n "$PR_NUMBER" && -n "${RHACHET_CLONE_SERIAL:-}" ]]; then
  WATCH_STATUS="$(get_push_watch_status "$PR_NUMBER")"
fi

# .what = did the watch fail? its line then opens with an error glyph
# .why  = a failed watch never fails the push, but its line must still reach
#         stderr, as every failure does (rule.require.skill-output-streams)
is_push_watch_fault() {
  [[ "$WATCH_STATUS" == "✋"* || "$WATCH_STATUS" == "💥"* ]]
}

# output results
# json mode emits one machine-readable line and is done; tree mode is the linear
# default below (no else — the early-exit keeps json off the tree path). a failed
# pr-open is a caller-must-fix constraint (exit 2): the push landed, but the pr
# did not open, so downstream automation must not read this as full success.
if [[ "$OUTPUT" == "json" ]]; then
  PR_STATUS_ESCAPED=$(escape_json_string "${PR_STATUS}${PR_CAUSE:+: $PR_CAUSE}")
  # watch is null when no pr was opened, so no watch was attempted
  WATCH_JSON="null"
  [[ -n "$WATCH_STATUS" ]] && WATCH_JSON="\"$(escape_json_string "$WATCH_STATUS")\""
  # each spot's miss of a fall to as-human, newline-joined; empty where none fell
  PR_JSON=$(printf '{"status":"pushed","push_target":"%s","pr":"%s","pr_status":"%s","auth":"%s","auth_spot":"%s","auth_fall_misses":"%s","watch":%s}' \
    "$PUSH_TARGET" "$PR_RESULT" "$PR_STATUS_ESCAPED" "$AUTH" "$GH_PR_TOKEN_SPOT" \
    "$(escape_json_string "$AUTH_FALL_MISSES")" "$WATCH_JSON")
  echo "$PR_JSON"
  # on a failed pr-open, duplicate the error line to stderr so a stderr-only
  # consumer (ci log scan, hook) sees the failure signal too — the tree path
  # below does the same on failure (rule.require.skill-output-streams). a
  # success stays stdout-only.
  if [[ "$PR_OK" == false ]]; then
    echo "$PR_JSON" >&2
    exit "$PR_FAIL_EXIT"
  fi
  # the push and pr landed, but the watch failed: its line rides stderr too
  is_push_watch_fault && echo "watch: $WATCH_STATUS" >&2
  exit 0
fi

# tree mode: precompute the outcome-dependent lines as conditional overrides of a
# sensible default (no else), then build the tree once and route it by outcome
PR_HEADER="bummer dude, pushed but the pr didn't open"
[[ "$PR_OK" == true ]] && PR_HEADER="cowabunga!"
METER_LINE="      └─ push: held → held (a push spends no use, revokes naught)"

TREE_OUTPUT=$(
  print_turtle_header "$PR_HEADER"
  print_tree_start "git.commit.push"
  echo "   ├─ push: $PUSH_STATUS"
  if [[ -n "$PR_STATUS" ]]; then
    echo "   ├─ pr: $PR_STATUS"
    [[ -n "$PR_CAUSE" ]] && echo "   │  └─ $PR_CAUSE"
    echo "   ├─ opened: $AUTH_WHO"
    # a fall to as-human names each spot's miss, one line each
    [[ -n "$AUTH_FALL_MISSES" ]] && print_auth_fall_misses "$AUTH_FALL_MISSES"
  fi
  [[ -n "$WATCH_STATUS" ]] && echo "   ├─ watch: $WATCH_STATUS"
  echo "   └─ meter"
  echo "$METER_LINE"
  if [[ "$PR_OK" == true ]]; then
    echo ""
    echo "🌊 now let's ride the release wave and catch any wipeouts"
    echo "   └─ rhx git.release --watch || rhx show.gh.test.errors"
  fi
)
# always to stdout; on a pr-open failure also to stderr, so a stderr-only
# consumer (a ci log scan) still sees why exit 2 happened — parity with every
# other failure path in this file (rule.require.skill-output-streams)
echo "$TREE_OUTPUT"
if [[ "$PR_OK" == false ]]; then
  echo "$TREE_OUTPUT" >&2
  exit "$PR_FAIL_EXIT"
fi
# the push and pr landed, but the watch failed: its line rides stderr too
is_push_watch_fault && echo "watch: $WATCH_STATUS" >&2
exit 0
