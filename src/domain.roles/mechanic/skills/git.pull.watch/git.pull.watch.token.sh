#!/usr/bin/env bash
######################################################################
# .what = read the github token for the daemon by the `--auth as-ehmpath` walk:
#         keyrack, then the box's own ehmpath robot gh login
#
# .why  = one walk serves every git skill that takes `--auth`, so the watch reads
#         the same spots, with the same bars, as a push or a comment does. a token
#         keyrack grants and github refuses is a keyrack miss, so the robot login
#         still serves and the watch does not pause. the read lives in its own file
#         so a test can drive it with no daemon loop around it
#
# usage:
#   source "$SKILL_DIR/git.pull.watch.operations.sh"
#   source "$SKILL_DIR/git.pull.watch.token.sh"
#   get_watch_token "$repo_root" as-ehmpath-via-keyrack   # the keyrack spot, at a root
#   get_watch_token "$repo_root" as-ehmpath-via-ambient   # the robot gh login spot
#
# guarantee:
#   - WATCH_TOKEN_STATUS is one of granted | locked | absent | blocked | refused | fault
#   - WATCH_TOKEN_SOURCE names the spot that paid: keyrack | ambient
#   - WATCH_TOKEN_MISS holds the walk's own miss line(s), for the log
#   - a fault is a read that could not answer (keyrack, or github could not be asked)
#   - always returns 0, so a caller branches on the status
######################################################################

# the walk: its own file in the daemon's bin, else its home beside this skill
# .note = the daemon runs from a copy of its files (v=$key/bin/), which carries the walk
WATCH_WALK_FILE="$WATCH_SKILL_DIR/keyrack.operations.sh"
[[ -f "$WATCH_WALK_FILE" ]] || WATCH_WALK_FILE="$WATCH_SKILL_DIR/../git.commit/keyrack.operations.sh"
# shellcheck source=../git.commit/keyrack.operations.sh
source "$WATCH_WALK_FILE"

# token of this tick: WATCH_TOKEN, WATCH_TOKEN_STATUS, WATCH_TOKEN_FAULT (the cause of a
# fault), WATCH_TOKEN_SOURCE (keyrack|ambient), WATCH_TOKEN_MISS (the walk's miss lines)
WATCH_TOKEN=""
WATCH_TOKEN_STATUS=""
WATCH_TOKEN_FAULT=""
WATCH_TOKEN_SOURCE=""
WATCH_TOKEN_MISS=""

# the key the keyrack spot reads, as the fix lines name it
WATCH_TOKEN_SLUG="EHMPATHY_SEATURTLE_GITHUB_TOKEN"

# .what = set WATCH_FAULT_CAUSE to the cause line of a file of tool stderr: its first `…Error:` line, else its last text line
# .why  = a fault names the tool's own words, in one line, read by builtins
set_watch_fault_cause_of_file() {
  local file="$1" line first="" last="" re='[A-Za-z]*Error: '
  WATCH_FAULT_CAUSE=""
  [[ -s "$file" ]] || return 0
  while IFS= read -r line || [[ -n "$line" ]]; do
    if [[ -z "$first" && "$line" =~ $re ]]; then
      first="$line"
    fi
    if [[ "$line" =~ [^[:space:]] ]]; then
      last="$line"
    fi
  done <"$file"
  if [[ -n "$first" ]]; then
    first="${first#"${first%%[A-Za-z]*}"}"
    WATCH_FAULT_CAUSE="${first:0:200}"
    return 0
  fi
  WATCH_FAULT_CAUSE="${last:0:200}"
  return 0
}

# .what = the token status a spot that paid naught leaves: from its keyrack status and its miss line
# .why  = the pause names its fix by this word; a refusal and a read that could not ask differ
# usage: as_watch_token_status_of_miss <keyrack status> <miss lines>
as_watch_token_status_of_miss() {
  local status="$1" miss="$2"
  [[ "$miss" == *"github refused the token"* ]] && { echo refused; return 0; }
  [[ "$miss" == *"github could not be asked"* ]] && { echo fault; return 0; }
  case "$status" in
    locked | absent | blocked) echo "$status" ;;
    *) echo fault ;;
  esac
}

# .what = read the token by one spot of the as-ehmpath walk, cwd at a watched repo root
# .why  = keyrack reads its key through a repo's own rhachet and manifest, and the robot
#         login bar reads that repo's git email, so the walk runs where a watch lives
# .note = the token rides memory only (the command substitution); the spot, miss, and
#         status files hold no secret. a daemon writes them in its own state dir
get_watch_token() {
  local root="$1" auth="$2" out="" rc=0 dir own_dir=0 spot status miss
  if [[ -n "${KEY_DIR:-}" && -d "${KEY_DIR:-}" ]]; then
    dir="$KEY_DIR/daemon.token.$$"
    mkdir -p "$dir"
  else
    dir="$(mktemp -d)"
    own_dir=1
  fi
  : >"$dir/spot"
  : >"$dir/status"
  : >"$dir/miss"
  : >"$dir/err"
  # .note = an empty root fails loud: `cd ""` succeeds in bash, and would read from the daemon's cwd
  out="$(
    {
      [[ -n "$root" ]] || { echo "no repo root named" >&2; exit 1; }
      cd "$root" 2>/dev/null || { echo "the repo root is gone: $root" >&2; exit 1; }
      fetch_github_token_by_auth auth="$auth" spot_file="$dir/spot" \
        miss_file="$dir/miss" status_file="$dir/status"
    } 2>>"$dir/err"
  )" || rc=$?
  spot="$(<"$dir/spot")"
  status="$(<"$dir/status")"
  miss="$(<"$dir/miss")"
  set_watch_fault_cause_of_file "$dir/err"
  [[ $own_dir -eq 1 ]] && rm -rf "$dir"

  WATCH_TOKEN="${out%%$'\n'*}"
  WATCH_TOKEN_MISS="$miss"
  WATCH_TOKEN_SOURCE=""
  WATCH_TOKEN_FAULT=""

  # the spot paid
  if [[ $rc -eq 0 && -n "$WATCH_TOKEN" ]]; then
    WATCH_TOKEN_STATUS="granted"
    WATCH_TOKEN_SOURCE="$spot"
    return 0
  fi

  # the walk could not begin, or the root is gone: a fault, with its cause
  WATCH_TOKEN=""
  if [[ $rc -ne 0 ]]; then
    WATCH_TOKEN_STATUS="fault"
    WATCH_TOKEN_FAULT="${WATCH_FAULT_CAUSE:-the token walk failed (exit $rc)}"
    return 0
  fi

  # a miss: the status names the fix; a fault names its cause
  WATCH_TOKEN_STATUS="$(as_watch_token_status_of_miss "$status" "$miss")"
  [[ "$WATCH_TOKEN_STATUS" == "fault" ]] \
    && WATCH_TOKEN_FAULT="$(as_watch_token_fault_of_miss "$miss" "$WATCH_FAULT_CAUSE")"
  return 0
}

# .what = the cause of a token fault: the walk's miss line where it names one, else keyrack's own stderr
# usage: as_watch_token_fault_of_miss <miss lines> <stderr cause>
as_watch_token_fault_of_miss() {
  local miss="$1" cause="$2" line
  line="${miss%%$'\n'*}"
  line="${line#keyrack: }"
  line="${line#granted, but }"
  [[ "$line" == *"github could not be asked"* ]] && { echo "${line:0:200}"; return 0; }
  [[ -n "$cause" ]] && { echo "$cause"; return 0; }
  echo "${line:-no reply}"
}
