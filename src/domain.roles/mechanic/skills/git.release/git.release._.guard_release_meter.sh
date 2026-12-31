#!/usr/bin/env bash
######################################################################
# .what = the release gate: may this tree ship now? if so, spend one use
#
# .why  = `git.release --mode apply` is the one act the release meter
#         guards. it reads ONLY git.release.uses — global ∧ org ∧ local —
#         and never the commit meter, so no commit grant can ship and a
#         release needs no commit grant (1.vision X1-X3)
#
# .note = a child process, never sourced: it loads the commit family's
#         hardened meter readers, whose render names overlap
#         git.release's own output.sh. a child keeps the two apart
#
# usage:
#   bash git.release._.guard_release_meter.sh --mode check || exit $?   # read only
#   bash git.release._.guard_release_meter.sh --mode spend --spent-nonce "$N" || exit $?   # read, then spend
#   bash git.release._.guard_release_meter.sh --mode spend --spent-nonce "$N" --approved-by kaia-nalu   # approval grants local; no spend
#
# .note = no mode raises the stamp. a refund is the apply's own act, made
#         in-process (git.release.operations.sh) and only while the file
#         still bears the nonce its spend wrote; an entry that raised the
#         stamp would let any caller mint release uses
#
# .why two modes = apply checks the stamp first, so a stampless crew meets
#         the stamp refusal before any other; it spends only at the arm of the
#         merge, so a refusal for a behind, dirty, or red pr spends naught
#
# guarantee:
#   - --approved-by grants the local level; the stamp is still read for
#     damage, and spend writes naught and prints "approval"
#   - exit 0 = allowed; under spend, one local use spent (none for "infinite"),
#     and stdout holds only the uses left, for the caller to announce
#   - exit 2 = blocked at one or more levels; one refusal names each level
#     and each human command
#   - exit 1 = a meter file is damaged; names the file
#   - unset at any level blocks; damage at any level blocks
######################################################################
set -euo pipefail

SKILL_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
COMMIT_SKILL_DIR="$(cd "$SKILL_DIR/../git.commit" && pwd)"
source "$COMMIT_SKILL_DIR/output.sh"
source "$COMMIT_SKILL_DIR/git.commit.operations.sh"
set_meter_scope release

# the mode: check reads only; spend reads, then spends. no default, so a
# caller that forgets the mode fails closed rather than spends by surprise
# --approved-by: the login whose approval of the pr head grants the local
#   level (the caller read it); the stamp is still read for damage, never spent
# --approval-cause: that the pr has no approval the gate counts, named under
#   the local refusal so the crew sees the second cure
# --approval-why: why none counts, one fact, rendered as a branch beneath it
# --approval-act: the one act that fits the why, rendered under 🥥
GATE_MODE=""
SPENT_NONCE=""
APPROVED_BY=""
APPROVAL_CAUSE=""
APPROVAL_WHY=""
APPROVAL_ACT=""
while [[ $# -gt 0 ]]; do
  case "$1" in
    --mode) GATE_MODE="${2:-}"; shift 2 ;;
    --spent-nonce) SPENT_NONCE="${2:-}"; shift 2 ;;
    --approved-by) APPROVED_BY="${2:-}"; shift 2 ;;
    --approval-cause) APPROVAL_CAUSE="${2:-}"; shift 2 ;;
    --approval-why) APPROVAL_WHY="${2:-}"; shift 2 ;;
    --approval-act) APPROVAL_ACT="${2:-}"; shift 2 ;;
    *) shift ;;
  esac
done
if [[ "$GATE_MODE" != "check" && "$GATE_MODE" != "spend" && "$GATE_MODE" != "preview" ]]; then
  echo "💥 MalfunctionError: guard_release_meter needs --mode check|spend|preview"
  echo "💥 MalfunctionError: guard_release_meter needs --mode check|spend|preview" >&2
  exit 1
fi
if [[ "$GATE_MODE" == "spend" && -z "$SPENT_NONCE" ]]; then
  echo "💥 MalfunctionError: guard_release_meter --mode spend needs --spent-nonce"
  echo "💥 MalfunctionError: guard_release_meter --mode spend needs --spent-nonce" >&2
  exit 1
fi

REPO_ROOT=$(git rev-parse --show-toplevel)
LOCAL_FILE="$REPO_ROOT/.meter/$RELEASE_LOCAL_METER_FILENAME"
LOCAL_FILE_SHOWN=".meter/$RELEASE_LOCAL_METER_FILENAME"

######################################################################
# .what = render a release refusal on both streams, then exit with its code
# .why  = one shape for every refusal of the gate: the class follows the
#         exit code (✋ 2 / 💥 1), and the body carries the remedy
# usage: refuse_release code=1|2 headline="..." [causes="..."] body="..."
#        causes = branches under the headline; body = the 🥥 cures
######################################################################
refuse_release() {
  local code="" headline="" causes="" body=""
  local arg
  for arg in "$@"; do
    case "$arg" in
      code=*) code="${arg#code=}" ;;
      headline=*) headline="${arg#headline=}" ;;
      causes=*) causes="${arg#causes=}" ;;
      body=*) body="${arg#body=}" ;;
    esac
  done

  local leaf="print_tree_constraint"
  [[ "$code" -eq 1 ]] && leaf="print_tree_malfunction"
  emit_both "$(
    print_turtle_header "bummer dude..."
    print_tree_start "git.release --mode apply"
    "$leaf" "$headline"
    [[ -n "$causes" ]] && echo "$causes"
    echo "$body"
  )"
  exit "$code"
}

######################################################################
# .what = the one act nearest the crew for a local-level block, as 🥥 lines
# .why  = progressive disclosure: the refusal shows only the act that fits
#         its cause. on a branch with a pull, that is its approval; with no
#         pull, the stamp. every other way to grant waits behind
#         `git.release.uses get`, named once
######################################################################
LOCAL_MORE_LINE="other ways to grant it: rhx git.release.uses get"
print_local_cures() {
  if [[ -n "$APPROVAL_CAUSE" ]]; then
    print_coconut_hint "${APPROVAL_ACT:-ask for a review: its approval grants the release}" \
      "$LOCAL_MORE_LINE"
    return 0
  fi
  print_coconut_hint "a sponsor grants $LOCAL_STAMP_NOUN: git.release.uses set --quant 1" \
    "$LOCAL_MORE_LINE"
}

######################################################################
# .what = the remedy for an org-level refusal, as a coconut hint
# .why  = an org refusal has two causes: no keyrack.yml to name the org
#         (the `allow --org` fix cannot run without one), or an org that
#         does not allow releases. each names its own fix
######################################################################
is_org_unnamed() {
  [[ "${ORG_BLOCK_REASON:-}" == *"keyrack.yml not found"* ]]
}

get_one_org_refusal_command() {
  if is_org_unnamed; then
    echo "echo 'org: <org>' > .agent/keyrack.yml"
    return 0
  fi
  echo "git.release.uses allow --org ${ORG_VALUE:-<org>}"
}

print_org_refusal_hint() {
  if is_org_unnamed; then
    print_coconut_hint "a human names the org in .agent/keyrack.yml" \
      "$(get_one_org_refusal_command)"
    return 0
  fi
  print_coconut_hint "ask your sponsor to allow releases for this org" \
    "$(get_one_org_refusal_command)"
}

######################################################################
# .what = spend one release use from the local quota
# .why  = the write is temp-then-`mv`, so a reader never sees a half file
# .note = a directory at the meter path would swallow the `mv` and report
#         success; the gate refuses it as damage instead
# .note = no lock spans the read and this write, so two concurrent applies on
#         one tree can both read 1 and both write 0. on one branch both merge
#         the same pr, so naught extra ships. but `--from <branch>` lets two
#         applies name two branches: then two prs merge on one granted use.
#         a concurrent `set` can also lose to the spend. the lock the meter
#         family owes covers all three:
#         `.dream/v2026_09_12.fix.org-state-mutations-are-an-unlocked-read-modify-write.md`
######################################################################
spend_one_release_use() {
  local uses_left=$((RELEASE_USES - 1))
  local write_status=0
  set_one_release_local_uses file="$LOCAL_FILE" uses="$uses_left" spent="$SPENT_NONCE" || write_status=$?
  if [[ "$write_status" -eq 1 ]]; then
    refuse_release code=1 headline="release quota file corrupt" \
      body="$(print_local_meter_damaged_fix file="$LOCAL_FILE_SHOWN")"
  fi
  if [[ "$write_status" -ne 0 ]]; then
    refuse_release code=1 headline="could not spend the release use; $LOCAL_FILE_SHOWN was not written" body=""
  fi
  RELEASE_USES_LEFT="$uses_left"
}

######################################################################
# .what = the one refusal for the levels that block
# .why  = progressive disclosure: a global or org block shows alone, since
#         neither an approval nor a stamp lifts it, and the local level is
#         the next trip, not this one. a local block alone names its cause
#         (that no approval counts, and why) and the one act nearest the crew
# usage: refuse_blocked_levels (reads BLOCKED_REASONS, BLOCKED_HINTS,
#        BLOCKED_COMMANDS)
######################################################################
refuse_blocked_levels() {
  local total=${#BLOCKED_REASONS[@]}
  if [[ "$total" -eq 1 ]]; then
    local headline="${BLOCKED_REASONS[0]}" causes=""
    if [[ "$LOCAL_INDEX" == "0" && -n "$APPROVAL_CAUSE" ]]; then
      headline="$APPROVAL_CAUSE"
      [[ -n "$APPROVAL_WHY" ]] && causes="      └─ $APPROVAL_WHY"
    fi
    refuse_release code=2 headline="$headline" causes="$causes" body="${BLOCKED_HINTS[0]}"
  fi
  local index branch
  emit_both "$(
    print_turtle_header "bummer dude..."
    print_tree_start "git.release --mode apply"
    print_tree_constraint "releases blocked at $total levels"
    for index in "${!BLOCKED_REASONS[@]}"; do
      branch="├─"
      [[ $((index + 1)) -eq "$total" ]] && branch="└─"
      echo "      $branch ${BLOCKED_REASONS[$index]}"
    done
    print_coconut_hint "a sponsor lifts each level that blocks" "${BLOCKED_COMMANDS[@]}"
  )"
  exit 2
}

# read all three levels first: damage at any level refuses as a malfunction;
# every block is collected, then refused once
BLOCKED_REASONS=()
BLOCKED_HINTS=()
BLOCKED_COMMANDS=()

# global level: one host-wide switch per meter
GLOBAL_STATUS=0
check_global_blocker || GLOBAL_STATUS=$?
if is_blocker_corrupt status="$GLOBAL_STATUS" corrupt="$GLOBAL_BLOCK_CORRUPT"; then
  refuse_release code=1 headline="release blocker file corrupt" \
    body="$(print_global_corrupt_note)"
fi
if is_blocker_set status="$GLOBAL_STATUS"; then
  BLOCKED_REASONS+=("releases blocked globally")
  BLOCKED_HINTS+=("$(print_coconut_hint "ask your sponsor to lift the global release blocker" \
    "git.release.uses allow --global")")
  BLOCKED_COMMANDS+=("git.release.uses allow --global")
fi

# org level: the org named in .agent/keyrack.yml must allow releases
ORG_STATUS=0
check_org_blocker || ORG_STATUS=$?
if is_blocker_corrupt status="$ORG_STATUS" corrupt="$ORG_BLOCK_CORRUPT"; then
  refuse_release code=1 headline="$ORG_CORRUPT_HEADLINE" \
    body="$(print_org_corrupt_body)"
fi
if is_blocker_set status="$ORG_STATUS"; then
  BLOCKED_REASONS+=("$ORG_BLOCK_REASON")
  BLOCKED_HINTS+=("$(print_org_refusal_hint)")
  BLOCKED_COMMANDS+=("$(get_one_org_refusal_command)")
fi

# local level: this tree's release stamp, or an approval that counts on the
# pr head. the stamp is read either way, so damage refuses as a malfunction
# even where an approval grants the level
LOCAL_STATUS=0
get_one_release_local_uses file="$LOCAL_FILE" || LOCAL_STATUS=$?
if [[ "$LOCAL_STATUS" -eq 1 ]]; then
  refuse_release code=1 headline="release quota file corrupt" \
    body="$(print_local_meter_damaged_fix file="$LOCAL_FILE_SHOWN")"
fi

# the local level blocks where no approval counts and the stamp grants none.
# a global or org block shows alone (progressive disclosure), so the local
# level joins the refusal only where no higher level blocks
LOCAL_INDEX=""
LOCAL_STAMP_NOUN=""
LOCAL_REASON=""
if [[ -z "$APPROVED_BY" && "$LOCAL_STATUS" -eq 2 ]]; then
  LOCAL_STAMP_NOUN="a release stamp"
  LOCAL_REASON="no release grant on this tree"
fi
if [[ -z "$APPROVED_BY" && "$LOCAL_STATUS" -eq 0 && "$RELEASE_USES" != "infinite" && "$RELEASE_USES" -le 0 ]]; then
  LOCAL_STAMP_NOUN="a new release stamp"
  LOCAL_REASON="no release uses left"
fi
if [[ -n "$LOCAL_REASON" && ${#BLOCKED_REASONS[@]} -eq 0 ]]; then
  LOCAL_INDEX=0
  BLOCKED_REASONS+=("$LOCAL_REASON")
  BLOCKED_HINTS+=("$(print_local_cures)")
  BLOCKED_COMMANDS+=("git.release.uses set --quant 1")
fi

# preview: the lines a plan shows, that apply would refuse and why, with no
# header and no indent; the caller frames them and names where to see more.
# never a refusal render, never a spend
if [[ "$GATE_MODE" == "preview" && ${#BLOCKED_REASONS[@]} -gt 0 ]]; then
  for PREVIEW_INDEX in "${!BLOCKED_REASONS[@]}"; do
    if [[ "$PREVIEW_INDEX" == "$LOCAL_INDEX" && -n "$APPROVAL_CAUSE" ]]; then
      echo "├─ apply would refuse: $APPROVAL_CAUSE"
      [[ -n "$APPROVAL_WHY" ]] && echo "│  └─ $APPROVAL_WHY"
      continue
    fi
    echo "├─ apply would refuse: ${BLOCKED_REASONS[$PREVIEW_INDEX]}"
  done
  exit 2
fi
if [[ "$GATE_MODE" == "preview" ]]; then
  exit 0
fi

# refuse once, with every level that blocks
if [[ ${#BLOCKED_REASONS[@]} -gt 0 ]]; then
  refuse_blocked_levels
fi

# a check spends naught
if [[ "$GATE_MODE" == "check" ]]; then
  exit 0
fi

# an approval grants the level and spends no use (F4): stdout says so, and
# the stamp is left as the sponsor wrote it
if [[ -n "$APPROVED_BY" ]]; then
  echo "approval"
  exit 0
fi

# spend one use; an unlimited grant spends none. stdout holds only the uses
# left, which the caller announces once its own render is done
if [[ "$RELEASE_USES" == "infinite" ]]; then
  echo "infinite"
  exit 0
fi
spend_one_release_use
echo "$RELEASE_USES_LEFT"
exit 0
