#!/usr/bin/env bash
######################################################################
# .what = read the github token for the daemon: the ehmpath seaturtle token,
#         else the grove's ambient machine token, else the box's own gh login
#
# .why  = a keyrack token wins where one is granted; a grove with no seaturtle
#         token still holds one machine token for every clone
#         (@all.prep.GITHUB_TOKEN). the watch only reads github, so where keyrack
#         grants neither, the box's gh login serves rather than a pause (S7). the
#         read lives in its own file so a test can drive it against the real
#         keyrack, with no daemon loop around it
#
# usage:
#   source "$SKILL_DIR/git.pull.watch.operations.sh"
#   source "$SKILL_DIR/git.pull.watch.token.sh"
#   get_watch_token "$repo_root"           # the seaturtle token
#   get_watch_token_ambient "$repo_root"   # the grove token; returns 1 if not granted
#   get_watch_token_login                  # the box's gh login; returns 1 if none
#
# guarantee:
#   - WATCH_TOKEN_STATUS is one of granted | locked | absent | blocked | fault
#   - WATCH_TOKEN_SOURCE names where a grant came from: seaturtle | ambient | login
#   - a reply that does not parse, or a grant with no secret, reads fault
#   - bounded at 30s per read; get_watch_token always returns 0, so a caller
#     branches on the status
######################################################################

# token of this tick: WATCH_TOKEN, WATCH_TOKEN_STATUS (granted|locked|absent|blocked|fault),
# WATCH_TOKEN_FAULT, the cause of a fault (keyrack's last stderr line), and
# WATCH_TOKEN_SOURCE, where a grant came from (seaturtle|ambient|login)
WATCH_TOKEN=""
WATCH_TOKEN_STATUS=""
WATCH_TOKEN_FAULT=""
WATCH_TOKEN_SOURCE=""

# .what = the status and secret of a keyrack json reply, tab-separated
# .why  = a reply that does not parse, or a grant with no secret, is a fault
as_watch_token_state() {
  set_watch_token_state "$1"
  printf '%s\t%s' "$WATCH_TS_STATUS" "$WATCH_TS_SECRET"
}

# .what = set WATCH_TS_STATUS and WATCH_TS_SECRET from a keyrack json reply, with one jq and no pipeline
# .why  = the pair read cost two jq forks, each behind a printf pipe and a command substitution
set_watch_token_state() {
  local out="$1" sep=$'\x1f'
  WATCH_TS_STATUS=""
  WATCH_TS_SECRET=""
  if [[ -n "$out" ]]; then
    IFS="$sep" read -r WATCH_TS_STATUS WATCH_TS_SECRET < <(jq -r '[(.status // ""), (.grant.key.secret // "")] | join("\u001f")' <<<"$out" 2>/dev/null) || true
  fi
  [[ -n "$WATCH_TS_STATUS" ]] || WATCH_TS_STATUS="fault"
  [[ "$WATCH_TS_STATUS" == "granted" && -z "$WATCH_TS_SECRET" ]] && WATCH_TS_STATUS="fault"
  return 0
}

# .what = set WATCH_FAULT_CAUSE to the cause line of a file of tool stderr: its first `…Error:` line, else its last text line
# .why  = as_watch_fault_cause reads stdin through a cat, a grep, a sed, and a cut, each behind a pipe; this reads a file by builtins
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

# the full slug of the token: org.env.KEY
# .why  = a bare key name needs a keyrack.yml at the cwd to build its slug, and a
#         watched repo may hold none; the full slug reads the same key from any root
WATCH_TOKEN_SLUG="ehmpathy.prep.EHMPATHY_SEATURTLE_GITHUB_TOKEN"

# .what = read the ehmpath github token from keyrack, cwd at a watch's repo root
# .why  = the repo's own rhachet reads it; a key outside a repo manifest reads
#         `absent` even when locked (R3), so the read runs where a manifest lives
# .note = bounded at 30s via run_watch_bounded, which serves where gnu timeout is absent
get_watch_token() {
  local root="$1" out="" err_file rc=0 bin="rhachet" own_err=0
  # .note = the daemon names a stderr file of its own life (KEY_DIR is its state dir), written over each read:
  #         no mktemp and no rm. a caller with no KEY_DIR gets a temp file, as before
  # .note = the reply holds the secret, so it rides memory only (the command substitution), never a file
  if [[ -n "${KEY_DIR:-}" && -d "${KEY_DIR:-}" ]]; then
    err_file="$KEY_DIR/daemon.token.err.$$"
    : >"$err_file"
  else
    err_file="$(mktemp)"
    own_err=1
  fi
  [[ -x "$root/node_modules/.bin/rhachet" ]] && bin="$root/node_modules/.bin/rhachet"
  # .note = the read is a command substitution, so its own cd never leaks: run_watch_rhachet's subshell is spared
  # .note = an empty root fails loud: `cd ""` succeeds in bash, and would read keyrack from the daemon's cwd
  out="$(
    {
      [[ -n "$root" ]] || { echo "no repo root named" >&2; exit 1; }
      cd "$root" 2>/dev/null || { echo "the repo root is gone: $root" >&2; exit 1; }
      run_watch_bounded 30 "$bin" keyrack get --key "$WATCH_TOKEN_SLUG" \
        --owner ehmpath --env prep --allow-dangerous --json
    } 2>>"$err_file"
  )" || rc=$?
  set_watch_fault_cause_of_file "$err_file"
  WATCH_TOKEN_FAULT="$WATCH_FAULT_CAUSE"
  [[ $own_err -eq 1 ]] && rm -f "$err_file"
  [[ $rc -eq 124 && -z "$WATCH_TOKEN_FAULT" ]] && WATCH_TOKEN_FAULT="keyrack gave no reply in 30s"
  set_watch_token_state "$out"
  WATCH_TOKEN_STATUS="$WATCH_TS_STATUS"
  WATCH_TOKEN="$WATCH_TS_SECRET"
  WATCH_TOKEN_SOURCE=""
  [[ "$WATCH_TOKEN_STATUS" == "granted" ]] && WATCH_TOKEN_SOURCE="seaturtle"
  return 0
}

# the full slug of the grove's ambient machine token
# .why  = an @all key serves every repo on the machine, with or without a manifest
WATCH_TOKEN_SLUG_AMBIENT="@all.prep.GITHUB_TOKEN"

# .what = read the grove's ambient machine token; on a grant, it becomes the token
# .why  = where the seaturtle token is absent, locked, or blocked, the machine token
#         every clone of the grove shares still reads github
# .note = returns 1 and leaves the token state as it was, where not granted, so the
#         pause still names the seaturtle fix
get_watch_token_ambient() {
  local root="$1" out status secret bin="rhachet"
  [[ -x "$root/node_modules/.bin/rhachet" ]] && bin="$root/node_modules/.bin/rhachet"
  out="$(
    {
      [[ -n "$root" ]] || exit 1
      cd "$root" 2>/dev/null || exit 1
      run_watch_bounded 30 "$bin" keyrack get --key "$WATCH_TOKEN_SLUG_AMBIENT" \
        --owner ehmpath --env prep --allow-dangerous --json
    } 2>/dev/null
  )" || true
  set_watch_token_state "$out"
  status="$WATCH_TS_STATUS"
  secret="$WATCH_TS_SECRET"
  [[ "$status" == "granted" ]] || return 1
  WATCH_TOKEN="$secret"
  WATCH_TOKEN_STATUS="granted"
  WATCH_TOKEN_FAULT=""
  WATCH_TOKEN_SOURCE="ambient"
  return 0
}

# .what = read the box's own gh login; on a grant, it becomes the token
# .why  = the watch only reads github, so where keyrack grants neither key, the gh auth
#         the box already holds serves rather than a pause (S7). a keyrack token still
#         wins: this read runs only after both keyrack reads come back without a grant
# .note = returns 1 and leaves the token state as it was, where gh holds no login,
#         so the pause still names the seaturtle fix
get_watch_token_login() {
  local secret
  secret="$(run_watch_bounded 30 gh auth token 2>/dev/null)" || return 1
  [[ -n "$secret" ]] || return 1
  WATCH_TOKEN="$secret"
  WATCH_TOKEN_STATUS="granted"
  WATCH_TOKEN_FAULT=""
  WATCH_TOKEN_SOURCE="login"
  return 0
}
