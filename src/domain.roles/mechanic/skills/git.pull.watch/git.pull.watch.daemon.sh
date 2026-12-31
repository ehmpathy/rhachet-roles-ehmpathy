#!/usr/bin/env bash
######################################################################
# .what = the pr-watch daemon: one per machine per key; ticks each 60s,
#         reads github per watched pr, alerts each watcher of ci failures,
#         new comments, approval, and the pr's end
#
# .why  = the mechanic that idles after a push is woken by github's own
#         signals, with no relay
#
# usage:
#   spawned by gen_watch_daemon, detached, from v=$key/bin/; never by hand
#   bash v=$key/bin/git.pull.watch.daemon.sh <key>
#
# guarantee:
#   - at boot, exits if another live daemon of its key holds the pid record (F1)
#   - runs from its own copy, cwd in the state dir; reads no spawner file (F10)
#   - exits once it holds zero watches, under the lock (F3)
#   - reads github with the token of the `--auth as-ehmpath` walk: keyrack, else
#     the box's ehmpath robot gh login; a keyrack token github refuses falls to
#     the robot login, and pauses only where that login misses too
#   - walks only at a due read with no token held, then holds the token until
#     github refuses it; a 401 earns one fresh walk and one retry before any
#     pause, and a tick with no due pr reads neither keyrack nor github
#   - a pr whose pull answers 404 ends its watches, with a note that names the
#     token that got it and the rewatch
#   - a read that faults doubles the pr's poll gap and starts its idle clock, so a
#     pr that never reads ok still ends at the idle ttl
#   - an alert sits in the outbox before its cursors advance, so a crash re-sends
#     at most once and never drops one (F6, F7)
#   - a rate limit holds every read until it lifts; an outage holds the cursors,
#     and one past 30 min earns one note per clone (A29, A30)
#   - a keyrack fault holds the reads of the tick and logs its cause; one past 30
#     min earns one note per clone, with the cause and the check
#   - a quiet pr is read less often: the gap doubles per quiet read, up to 30 min;
#     a change, a push, or a fresh watch snaps it back to one tick
#   - a pr with no change for a week ends its watches, with a note that names the rewatch
#   - an older key's watch whose repo root runs this key now is taken, cursors and
#     held alerts with it (an ended one with its end mark), so an upgrade moves every
#     clone at once; an older key's watch whose repo root is gone is reaped
#   - a record is written back only under the key lock and only if it still
#     stands, so a `del` or a `set` move is never undone by a tick in flight
######################################################################
set -uo pipefail

# .note = a daemon spawned from a session whose PATH lacks gh or jq would read naught
#         and blame github thirty minutes later; it exits at boot instead, before its
#         sources or its pid claim, so the findsert names the absent tool
for tool in gh jq; do
  command -v "$tool" >/dev/null 2>&1 || { echo "boot defect: $tool is not on PATH ($PATH)"; exit 1; }
done

DAEMON_DIR="$(cd -P "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# .note = a source that fails is a boot defect: exit before the pid record is
#         claimed, so the findsert reports it rather than a daemon that half runs
# shellcheck source=git.pull.watch.operations.sh
source "$DAEMON_DIR/git.pull.watch.operations.sh" || { echo "boot defect: could not source git.pull.watch.operations.sh"; exit 1; }
# shellcheck source=git.pull.watch.github.sh
source "$DAEMON_DIR/git.pull.watch.github.sh" || { echo "boot defect: could not source git.pull.watch.github.sh"; exit 1; }
# shellcheck source=git.pull.watch.alert.sh
source "$DAEMON_DIR/git.pull.watch.alert.sh" || { echo "boot defect: could not source git.pull.watch.alert.sh"; exit 1; }
# shellcheck source=git.pull.watch.token.sh
source "$DAEMON_DIR/git.pull.watch.token.sh" || { echo "boot defect: could not source git.pull.watch.token.sh"; exit 1; }

KEY="${1:-}"
[[ -n "$KEY" ]] || { echo "git.pull.watch.daemon: a key is required" >&2; exit 2; }
KEY_DIR="$(get_watch_key_dir "$KEY")"

# .note = the daemon writes cursors, alerts, and cached github bodies; only its owner
#         may read them. set here, not in the sourced files, so no verb inherits it
umask 077

# .what = the most bytes daemon.log keeps; past it, the oldest lines go
WATCH_LOG_MAX_BYTES="${GIT_PULL_WATCH_LOG_MAX_BYTES:-1048576}"

# .what = how long a repeated log line stays quiet before it logs again
WATCH_LOG_REPEAT_SECONDS="${GIT_PULL_WATCH_LOG_REPEAT_SECONDS:-3600}"

# .what = recent log lines, as `epoch<TAB>text`, newest last, at most 50
WATCH_LOG_SEEN=""

# .what = a log line with a timestamp; a line repeated within the hour logs once
# .why  = stdout goes to daemon.log; a timestamp lets a reader line it up with a tick.
#         a fault that recurs each tick would else add ~140 KB a day for the life of a
#         watch, so its repeats stay quiet until the hour passes
log_watch() {
  local text="$*" now row
  now="$(get_watch_epoch_now)"
  row="$(printf '%s\n' "$WATCH_LOG_SEEN" | awk -F '\t' -v t="$text" '$2 == t { at = $1 } END { print at }')"
  [[ -n "$row" && $((now - row)) -lt $WATCH_LOG_REPEAT_SECONDS ]] && return 0
  WATCH_LOG_SEEN="$(printf '%s\n' "$WATCH_LOG_SEEN" | awk -F '\t' -v t="$text" 'NF && $2 != t' | tail -n 49)"$'\n'"$now"$'\t'"$text"
  echo "$(get_watch_iso_now) $text"
}

# .what = cut daemon.log to its last WATCH_LOG_MAX_BYTES, in place
# .why  = the daemon's stdout holds the log open in append mode, so the cut rewrites
#         the same file rather than swap it; each later write lands at the new end
WATCH_LOG_CAPPED_AT=0
set_watch_log_capped() {
  local log="$KEY_DIR/daemon.log" size tmp
  WATCH_LOG_CAPPED_AT="$(get_watch_epoch_now)"
  size="$(wc -c <"$log" 2>/dev/null || echo 0)"
  [[ ${size// /} -gt $WATCH_LOG_MAX_BYTES ]] || return 0
  tmp="$(mktemp)" || return 0
  tail -c "$WATCH_LOG_MAX_BYTES" "$log" >"$tmp" 2>/dev/null && cat "$tmp" >"$log"
  rm -f "$tmp"
  return 0
}

######################################################################
# boot: claim the pid record, or leave (F1)
######################################################################

take_watch_lock "$KEY_DIR" || { log_watch "boot: lock timed out; exit"; exit 1; }
PID_PRIOR="$(get_watch_daemon_pid "$KEY_DIR")"
PROBE_RC=1
[[ -n "$PID_PRIOR" && "$PID_PRIOR" != "$$" ]] && { is_watch_daemon_pid "$PID_PRIOR" "$KEY"; PROBE_RC=$?; }
# a live holder, or one `ps` cannot name, keeps the key: never a twin (F1)
if [[ $PROBE_RC -eq 0 || $PROBE_RC -eq 2 ]]; then
  drop_watch_lock "$KEY_DIR"
  log_watch "boot: daemon pid $PID_PRIOR already holds key $KEY; exit"
  exit 0
fi
jq -n --argjson pid "$$" --arg key "$KEY" --arg at "$(get_watch_iso_now)" \
  '{ pid: $pid, key: $key, bootedAt: $at }' | set_watch_file_atomic "$KEY_DIR/daemon.pid"
get_watch_epoch_now | set_watch_file_atomic "$KEY_DIR/daemon.heartbeat"
drop_watch_lock "$KEY_DIR"
set_watch_log_capped
log_watch "boot: daemon pid $$ key $KEY tick ${WATCH_TICK_SECONDS}s"

# .what = on exit, clear the pid record if it still names this process
# .why  = a record left behind reads as stale and costs the next findsert a
#         probe; a record that names a successor is never touched
on_watch_daemon_exit() {
  if [[ "$(get_watch_daemon_pid "$KEY_DIR")" == "$$" ]]; then
    rm -f "$KEY_DIR/daemon.pid"
  fi
  # the awaited sleep would outlive the daemon by up to one tick
  local job
  for job in $(jobs -p); do
    kill "$job" 2>/dev/null || true
  done
}
trap on_watch_daemon_exit EXIT
trap 'exit 0' TERM INT

######################################################################
# the diff: github state × watch cursors → events, cursors, end
######################################################################

# .what = one watch's events since its cursors, as json
# .why  = one pure jq transform, so the tick reads as narrative
# input: { watch, pull, checks, issueComments, reviewComments, reviews, ledger, peers }
# output: { events: [...], cursors: {...}, prEnd: null|"merged"|"closed" }
WATCH_DIFF_JQ='
  def is_failed: (.status == "completed") and ([.conclusion] | inside(["failure","cancelled","timed_out","action_required"]));
  def is_bot: ((.user.type // "") == "Bot") or ((.user.login // "") | endswith("[bot]"));
  # a peer clone is labeled on proof, never on text alone (A20): its comment id
  # sits in some clone ledger on this box, or it opens with the 🐢 mark that
  # git.pull.comment.set writes AND its author is a bot or a login that wrote a
  # ledgered comment. a stranger who types 🐢 reads as human
  def is_peer($peers; $peerLogins): (.id as $id | $peers | any(. == $id))
    or (((.body // "") | startswith("🐢")) and (is_bot or ((.user.login // "") as $l | $peerLogins | any(. == $l))));
  def who($peers; $peerLogins): if is_peer($peers; $peerLogins) then "clone" elif is_bot then "bot" else "human" end;
  # a control byte (an escape, a tab, a bell) in text from github would make the
  # whole alert undeliverable at `clone say`, so every github string is cleaned:
  # a whole ansi sequence goes (never a half that leaves `[31m`), a tab reads as a
  # space so words stay apart, and any other control byte goes
  def clean: "\(. // "")"
    | gsub("(\u001b\\[|\u009b)[0-?]*[ -/]*[@-~]"; "")
    | gsub("\u001b[@-_]"; "")
    | gsub("\t"; " ")
    | gsub("\\p{Cc}"; "");
  # an inline review comment names its file and line, so the clone opens the spot at once
  def file_line: if (.path // "") == "" then null else "\(.path | clean):\(.line // .original_line // "?")" end;
  # the excerpt reads prose only: a fence line and each line inside a fence go, so a
  # suggestion-only comment reads `(a suggestion)`, never its bare ```suggestion fence
  def prose_lines: reduce ((.body // "") | split("\n"))[] as $l ({ fenced: false, out: [] };
    if ($l | test("^\\s*```")) then .fenced = (.fenced | not)
    elif .fenced or ($l | test("\\S") | not) then .
    else .out += [$l] end) | .out;
  def has_fence: (.body // "") | test("```");
  def first_line_whole: ((prose_lines | .[0])
    // (if ((.body // "") | test("```suggestion")) then "(a suggestion)" elif has_fence then "(a code block)" else "" end))
    | clean;
  def first_line: (first_line_whole | .[0:120]);
  # the alert marks a cut excerpt with an ellipsis, so the clone knows to read the
  # rest: a first line past 120 chars, a second prose line, or a fence
  def line_cut: ((first_line_whole | length) > 120)
    or ((prose_lines | length) > 1)
    or has_fence;
  def is_own($ledger): . as $id | $ledger | any(. == $id);
  def max_id($rows; $prior): ([$prior] + [$rows[]?.id]) | max;
  . as $in
  | $in.watch.cursors as $c
  | ($in.pull.head.sha // null) as $head
  | ($in.ledger // []) as $ledger
  | ($in.peers // []) as $peers
  | ([($in.issueComments // [])[], ($in.reviewComments // [])[], ($in.reviews // [])[]]
     | map(select(.id as $id | $peers | any(. == $id)) | .user.login // empty) | unique) as $peerLogins
  | (if $c.headSha == $head then ($c.checkRunIdsSeen // []) else [] end) as $seen
  | [($in.checks.check_runs // [])[]] as $runs
  | (if ($in.checksUnwatched // "") != "" then "unwatched" elif ($runs | length) == 0 then "none" elif ($runs | any(is_failed)) then "failed"
     elif ($runs | all(.status == "completed")) then "passed" else "unfinished" end) as $ci
  | [$runs[] | select(is_failed)] as $failed
  | [$failed[] | select(.id as $id | $seen | any(. == $id) | not)] as $failedNew
  | [($in.issueComments // [])[] | select(.id > $c.issueCommentIdMax) | select(.id | is_own($ledger) | not)] as $issueNew
  | [($in.reviewComments // [])[] | select(.id > $c.reviewCommentIdMax) | select(.id | is_own($ledger) | not)] as $reviewCommentNew
  | [($in.reviews // [])[] | select(.id > $c.reviewIdMax)] as $reviewNew
  | (if $in.pull.merged == true then "merged" elif $in.pull.state == "closed" then "closed" else null end) as $prEnd
  | ($in.watch.primed == true) as $primed
  | ($in.watch.setAt // "9999") as $setAt
  # the prime tick alerts only what happened after the watch was set, so a check
  # that fails between `set` and the first tick still alerts (A3 holds: older stays quiet)
  | def fresh($t): $primed or ("\($t // "")" >= $setAt);
    {
      events: (
        [ $failedNew[] | select(fresh(.completed_at)) | { kind: "ci.failed", name: (.name | clean), conclusion: (.conclusion | clean), head: (($head | clean) | .[0:7]), url: (.html_url | clean) } ]
        + [ $issueNew[] | select(fresh(.created_at)) | { kind: "comment.new", label: "comment", author: ((.user.login // "?") | clean), who: who($peers; $peerLogins), line: first_line, lineCut: line_cut, url: (.html_url | clean) } ]
        + [ $reviewCommentNew[] | select(fresh(.created_at)) | { kind: "comment.new", label: "review comment", author: ((.user.login // "?") | clean), who: who($peers; $peerLogins), file: file_line, line: first_line, lineCut: line_cut, url: (.html_url | clean) } ]
        + [ $reviewNew[] | select(fresh(.submitted_at)) | select(.state == "APPROVED") | { kind: "review.approved", author: ((.user.login // "?") | clean), who: who($peers; $peerLogins), ci: $ci, url: (.html_url | clean) } ]
        + [ $reviewNew[] | select(fresh(.submitted_at)) | select(.state != "APPROVED" and ((.state == "CHANGES_REQUESTED") or ((.body // "") | test("\\S")))) | { kind: "comment.new", label: ("review: " + (.state | ascii_downcase | gsub("_"; " "))), author: ((.user.login // "?") | clean), who: who($peers; $peerLogins), line: first_line, lineCut: line_cut, reviewId: .id, url: (.html_url | clean) } ]
      ),
      cursors: {
        headSha: $head,
        checkRunIdsSeen: (($seen + [$failed[].id]) | unique),
        issueCommentIdMax: max_id($in.issueComments // []; $c.issueCommentIdMax),
        reviewCommentIdMax: max_id($in.reviewComments // []; $c.reviewCommentIdMax),
        reviewIdMax: max_id($in.reviews // []; $c.reviewIdMax)
      },
      prEnd: $prEnd
    }
'

######################################################################
# per-tick operations
######################################################################

# .what = touch the heartbeat
# .why  = a findsert reads its age to tell a live daemon from a wedged one
set_watch_heartbeat() {
  get_watch_epoch_now | set_watch_file_atomic "$KEY_DIR/daemon.heartbeat"
}

# .what = touch the heartbeat, only while the daemon itself lives
# .why  = a bound inside `$(…)` returns in a subshell; `$$` stays the daemon's pid
#         there, so an orphan subshell of a killed daemon never forges a fresh tick
set_watch_heartbeat_if_daemon_lives() {
  kill -0 "$$" 2>/dev/null || return 0
  set_watch_heartbeat
}

# every bound that returns touches the heartbeat, so no call site can forget it
WATCH_ON_BOUND_DONE=set_watch_heartbeat_if_daemon_lives

# .what = delete one watch life and its outbox, under the key lock
# .why  = a held alert for a gone watch has no clone to reach; it leaves too.
#         the lock and the life id keep a `set` that renewed the record since
#         this tick judged it: the new life stays
# .note = a lock that times out leaves the record; the next tick judges it again
# usage: del_watch_record <record> <watch_id>   # the life id read when the tick judged it
del_watch_record() {
  local record="$1" watch_id="$2"
  del_watch_record_locked "$record" "$watch_id" \
    || log_watch "lock timed out; $(basename "$record") stays until the next tick"
}

# .what = put one alert in the outbox of a watch
# .why  = every alert lands on disk before it is sent, so a refusal or a crash
#         holds it rather than drops it (F6); the name sorts oldest first
# usage: set_watch_outbox_entry <record> <text> [kind]
# .note = `kind` names a note that a later state retracts (`paused`), so the daemon
#         can drop it once the state is over
set_watch_outbox_entry() {
  local record="$1" text="$2" kind="${3:-}" stem
  stem="$(basename "$record" .json)"
  jq -n --arg text "$text" --arg at "$(get_watch_iso_now)" --arg kind "$kind" \
    '{ text: $text, tries: 0, heldAt: $at } + (if $kind != "" then { kind: $kind } else {} end)' \
    | set_watch_file_atomic "$(gen_watch_outbox_entry_path "$KEY_DIR" "$stem")"
}

# .what = drop every outbox entry of one kind, under the key lock
# .why  = a pause note still held when the daemon resumes would reach the clone as a
#         live fault (#1528); the resume retracts it
del_watch_outbox_entries_of_kind() {
  local kind="$1" entry
  take_watch_lock "$KEY_DIR" || { log_watch "lock timed out; held $kind notes stay until the next resume"; return 0; }
  while IFS= read -r entry; do
    [[ -f "$entry" ]] || continue
    [[ "$(jq -r '.kind // ""' "$entry" 2>/dev/null)" == "$kind" ]] || continue
    rm -f "$entry"
    log_watch "drop held $kind note $(basename "$entry")"
  done < <(get_all_watch_outbox_entries)
  drop_watch_lock "$KEY_DIR"
}

# .what = exit if the key holds zero watches; checked under the lock
# .why  = a `set` writes its record before it takes the lock, so a record
#         that lands as the daemon leaves is seen here, or spawns a fresh daemon
exit_watch_daemon_if_idle() {
  [[ -n "$(get_all_watch_records "$KEY_DIR")" ]] && return 0
  take_watch_lock "$KEY_DIR" || return 0
  if [[ -z "$(get_all_watch_records "$KEY_DIR")" ]]; then
    rm -f "$KEY_DIR/daemon.pid"
    # the pause and outage marks belong to this life; the next daemon judges afresh
    rm -f "$KEY_DIR"/daemon.paused* "$KEY_DIR"/daemon.unreachable* "$KEY_DIR"/daemon.tokenfault*
    # the caches and the bin copy serve only a live daemon; the next spawn copies bin
    # afresh under this same lock, and every pr reads cold, so naught stale stays
    rm -rf "${KEY_DIR:?}/cache" "${KEY_DIR:?}/bin"
    drop_watch_lock "$KEY_DIR"
    log_watch "zero watches; exit"
    exit 0
  fi
  drop_watch_lock "$KEY_DIR"
}

# .what = drop each watch whose clone is dead or gone (A17)
# .why  = a dead clone on a quiet pr is found with no event; its watch must
#         end, or the daemon could never reach zero watches and exit (F3)
# .note = one clone list per repo root per tick; `unknown` holds the watch
# .note = a repo root that is no longer a dir (a removed worktree) is an answer,
#         not a fault: no clone can live there, so its watches drop
del_watch_records_of_dead_clones() {
  local root list
  while IFS= read -r root; do
    [[ -n "$root" ]] || continue
    if [[ ! -d "$root" ]]; then
      del_watch_records_at_root "$root" "repo root gone"
      continue
    fi
    list="$(get_watch_clone_list "$root")"
    del_watch_records_of_dead_clones_at_root "$root" "$list"
  done < <(get_all_watch_repo_roots)
}

# .what = drop every watch at one repo root
# usage: del_watch_records_at_root <root> <why>
del_watch_records_at_root() {
  local root="$1" why="$2" record row_root watch_id
  while IFS= read -r record; do
    [[ -n "$record" ]] || continue
    row_root="" watch_id=""
    IFS=$'\x1f' read -r row_root watch_id < <(get_watch_record_fields "$record" .repoRoot .watchId)
    [[ "$row_root" == "$root" ]] || continue
    log_watch "$why ($root); drop $(basename "$record")"
    del_watch_record "$record" "$watch_id"
  done < <(get_all_watch_records "$KEY_DIR")
}

# .what = every repo root that holds a watch of this key, once each
get_all_watch_repo_roots() {
  local record
  while IFS= read -r record; do
    [[ -n "$record" ]] && jq -r '.repoRoot' "$record"
  done < <(get_all_watch_records "$KEY_DIR") | sort -u
}

# .what = drop each watch at one repo root whose clone the clone list names dead or gone
del_watch_records_of_dead_clones_at_root() {
  local root="$1" list="$2" record row_root serial watch_id reach
  while IFS= read -r record; do
    [[ -n "$record" ]] || continue
    row_root="" serial="" watch_id=""
    IFS=$'\x1f' read -r row_root serial watch_id < <(get_watch_record_fields "$record" .repoRoot .cloneSerial .watchId)
    [[ "$row_root" == "$root" ]] || continue
    reach="$(as_watch_clone_reach "$list" "$serial")"
    if [[ "$reach" == "DEAD" || "$reach" == "absent" ]]; then
      log_watch "clone $serial is $reach; drop $(basename "$record")"
      del_watch_record "$record" "$watch_id"
    fi
  done < <(get_all_watch_records "$KEY_DIR")
}

# .what = pause: one paused alert per clone, once per pause cause (F7)
# .why  = a daemon that reads naught must say so, or the mechanic believes it
#         is watched; `daemon.paused` holds the cause, so the alert goes once
#         per cause, and a new cause (locked → expired) names its own fix
# .note = `daemon.paused.told` holds the clones told of this cause, so a clone
#         that sets its first watch mid-pause is told too, on the next tick
set_watch_paused() {
  local status="$1"
  if [[ "$(cat "$KEY_DIR/daemon.paused" 2>/dev/null || echo "")" != "$status" ]]; then
    log_watch "paused: token $status"
    rm -f "$KEY_DIR/daemon.paused.told"
    printf '%s' "$status" | set_watch_file_atomic "$KEY_DIR/daemon.paused"
  fi
  WATCH_NOTE_KIND=paused set_watch_note_per_untold_clone "$KEY_DIR/daemon.paused.told" as_watch_paused_text "$status"
}

# .what = the pause is over: clear its marks, and make each watched pr due at once
# .why  = the next pause starts fresh, and tells every clone again; a pr whose gap
#         grew while the token was out reads now, rather than wait out up to the cap
del_watch_paused() {
  [[ -f "$KEY_DIR/daemon.paused" ]] || return 0
  rm -f "$KEY_DIR/daemon.paused" "$KEY_DIR/daemon.paused.told"
  log_watch "resumed: github accepts the token"
  del_watch_outbox_entries_of_kind paused
  set_watch_all_prs_due
}

# .what = the serials of every clone that holds a watch of this key, once each
get_all_watch_clone_serials() {
  local record
  while IFS= read -r record; do
    [[ -n "$record" ]] && jq -r '.cloneSerial' "$record"
  done < <(get_all_watch_records "$KEY_DIR") | sort -u
}

# .what = the prs one clone watches, as `#1220, #1221`
get_watch_prs_of_clone() {
  local serial="$1" record
  while IFS= read -r record; do
    [[ -n "$record" ]] && jq -r --arg s "$serial" 'select(.cloneSerial == $s) | "#\(.pr)"' "$record"
  done < <(get_all_watch_records "$KEY_DIR") | paste -sd, - | sed 's/,/, /g'
}

# .what = one watch record of one clone, or empty
# .why  = a note per clone rides one of its watches' outboxes, so it is delivered
#         to that clone's repo root by that clone's serial
get_one_watch_record_of_clone() {
  local serial="$1" record
  while IFS= read -r record; do
    [[ -n "$record" && "$(jq -r '.cloneSerial' "$record")" == "$serial" ]] && { echo "$record"; return 0; }
  done < <(get_all_watch_records "$KEY_DIR")
  return 0
}

# .what = queue one note to one clone; the note names its prs
# usage: set_watch_note_for_clone <serial> <text_fn> [arg...]   # text_fn gets the prs last
# returns: 0 queued · 1 the clone holds no watch now, so no outbox holds a note
set_watch_note_for_clone() {
  local serial="$1" text_fn="$2"
  shift 2
  local record
  record="$(get_one_watch_record_of_clone "$serial")"
  [[ -n "$record" ]] || return 1
  set_watch_outbox_entry "$record" "$("$text_fn" "$@" "$(get_watch_prs_of_clone "$serial")")" "${WATCH_NOTE_KIND:-}"
}

# .what = queue one note to each clone with a watch that the told file does not
#         yet name; then name it there
# .why  = a box-wide fault (token, outage) is one note per clone, not one per
#         watch; a clone that joins mid-fault is told on its first tick, once
# usage: set_watch_note_per_untold_clone <told_file> <text_fn> [arg...]
# .note = the note lands before the serial is named told: a crash between the two
#         re-sends the note once on the next tick, and never loses it
set_watch_note_per_untold_clone() {
  local told="$1" text_fn="$2"
  shift 2
  local serial
  while IFS= read -r serial; do
    [[ -n "$serial" ]] || continue
    grep -qxF "$serial" "$told" 2>/dev/null && continue
    set_watch_note_for_clone "$serial" "$text_fn" "$@" || continue
    echo "$serial" >>"$told"
  done < <(get_all_watch_clone_serials)
}

# .what = is a rate limit still in force? clears the record once it lifts (A29)
# .why  = a read before the reset earns only another refusal and may lengthen
#         a secondary limit; the tick waits it out
is_watch_backoff_live() {
  local until
  [[ -f "$KEY_DIR/daemon.backoff" ]] || return 1
  until="$(cat "$KEY_DIR/daemon.backoff")"
  [[ "$until" =~ ^[0-9]+$ && "$until" -gt "$(get_watch_epoch_now)" ]] && return 0
  rm -f "$KEY_DIR/daemon.backoff"
  log_watch "rate limit lifted; reads resume"
  return 1
}

# .what = hold every read until the rate limit lifts; cursors hold, so no event is lost
# .why  = one token serves every pr on the box, so a limit on one read binds them all
set_watch_backoff() {
  local cache="$1" until
  until="$(cat "$cache/ratelimit.until" 2>/dev/null || echo "")"
  [[ "$until" =~ ^[0-9]+$ ]] || until=$(( $(get_watch_epoch_now) + 60 ))
  rm -f "$cache/ratelimit.until"
  printf '%s' "$until" | set_watch_file_atomic "$KEY_DIR/daemon.backoff"
  log_watch "rate limited until epoch $until; reads hold, cursors hold"
}

# .what = start an outage clock at its first failed tick; once the outage
#         outlasts the note bound, queue one note per clone (A30)
# .why  = a blip needs no word; a long silence must be named, or the clone
#         reads a quiet pr where in truth the daemon is blind
# usage: set_watch_outage <name> <text_fn> [arg...]   # text_fn gets minutes first, prs last
# .note = `daemon.$name.told` names each clone told of this outage, so the note
#         goes once per clone, and a clone that joins mid-outage is told too
set_watch_outage() {
  local name="$1" text_fn="$2"
  shift 2
  local mark="$KEY_DIR/daemon.$name" since now
  now="$(get_watch_epoch_now)"
  [[ -f "$mark" ]] || printf '%s' "$now" | set_watch_file_atomic "$mark"
  # a clock that did not land, or that holds no number, arms no note: an empty
  # start would read as an outage since the epoch, and alert at once
  since="$(cat "$mark" 2>/dev/null || echo "")"
  if [[ ! "$since" =~ ^[0-9]+$ ]]; then
    log_watch "$name clock unreadable at $mark; no note this tick"
    rm -f "$mark"
    return 0
  fi
  [[ $(( now - since )) -ge $WATCH_UNREACHABLE_NOTE_SECONDS ]] || return 0
  [[ -f "$mark.told" ]] || log_watch "$name since epoch $since; note sent"
  touch "$mark.told"
  set_watch_note_per_untold_clone "$mark.told" "$text_fn" "$(as_watch_minutes_ceil "$(( now - since ))")" "$@"
}

# .what = the outage is over: clear its marks
# .why  = the next outage starts its own clock and earns its own note
del_watch_outage() {
  local name="$1" said="$2" mark="$KEY_DIR/daemon.$1"
  [[ -f "$mark" ]] || return 0
  rm -f "$mark" "$mark.told"
  log_watch "$said"
}

# .what = github gave no reply, or a 5xx: the outage clock of github itself
set_watch_unreachable() {
  set_watch_outage unreachable as_watch_unreachable_text
}

# .what = github answered: its outage is over
del_watch_unreachable() {
  del_watch_outage unreachable "github reachable again"
}

# .what = record a failed read of one pr in its cache dir: since, rc, cause
# .why  = one pr that fails each tick must not hide behind another that reads fine;
#         its own clock names it in `get`, and an outage of that pr alone earns a note
# .note = `since` holds from the first failed read; rc and cause track the latest
set_watch_pr_read_fault() {
  local repo="$1" pr="$2" rc="$3" cause="$4" cache file since
  cache="$(get_watch_pr_cache_dir "$repo" "$pr")"
  mkdir -p "$cache"
  file="$cache/read.fault"
  since="$(jq -r '.since // empty' "$file" 2>/dev/null || echo "")"
  [[ "$since" =~ ^[0-9]+$ ]] || since="$(get_watch_epoch_now)"
  jq -n -c --argjson since "$since" --argjson rc "$rc" --arg cause "$cause" \
    '{ since: $since, rc: $rc, cause: $cause }' | set_watch_file_atomic "$file"
}

# .what = a good read of one pr: its fault clock and its told list go
del_watch_pr_read_fault() {
  local cache
  cache="$(get_watch_pr_cache_dir "$1" "$2")"
  rm -f "$cache/read.fault" "$cache/read.fault.told"
}

# .what = once one pr has been unreachable past the note bound, while others read
#         fine, queue one outage note to each clone that watches it
# .why  = a box-wide note would say github is down; here only this pr is dark, so its
#         own watchers hear it, once per fault, and no other clone is woken
# .note = only an unreachable read (no reply, a 5xx) earns an outage note. a pull 404
#         ends its watch with a gone note (set_watch_gone_ended); a 403 or other dark read
#         shows in `get` and ends at the idle ttl
set_watch_pr_outage_notes() {
  local repo="$1" pr="$2" cache file since rc now record serial told
  cache="$(get_watch_pr_cache_dir "$repo" "$pr")"
  file="$cache/read.fault"
  told="$cache/read.fault.told"
  IFS=$'\t' read -r since rc < <(jq -r '[.since, .rc] | @tsv' "$file" 2>/dev/null) || return 0
  [[ "$rc" == "5" && "$since" =~ ^[0-9]+$ ]] || return 0
  now="$(get_watch_epoch_now)"
  [[ $(( now - since )) -ge $WATCH_UNREACHABLE_NOTE_SECONDS ]] || return 0
  while IFS= read -r record; do
    [[ -n "$record" ]] || continue
    serial="$(jq -r '.cloneSerial' "$record" 2>/dev/null || echo "")"
    [[ -n "$serial" ]] || continue
    grep -qxF "$serial" "$told" 2>/dev/null && continue
    set_watch_outbox_entry "$record" "$(as_watch_unreachable_text "$(as_watch_minutes_ceil "$(( now - since ))")" "#$pr")"
    echo "$serial" >>"$told"
    log_watch "github unreachable for $repo#$pr alone since epoch $since; note sent to $serial"
  done < <(get_all_watch_records_of_pr "$repo" "$pr")
}

# .what = diff one watch against its pr state; queue its alert; advance its cursors
# .why  = the alert lands in the outbox before the cursors move, so a crash
#         between the two re-sends at most once and never drops one (F6, F7)
set_watch_alert_for_record() {
  local record="$1" state_file="$2" serial diff events end closed_by text repo pr ledger peers watch_id unwatched
  watch_id="$(jq -r '.watchId // ""' "$record")"
  serial="$(jq -r '.cloneSerial' "$record")"
  repo="$(jq -r '.repo' "$record")"
  pr="$(jq -r '.pr' "$record")"

  # an unreadable ledger could echo the clone's own words (F5); hold this watch,
  # cursors and all, until it reads again
  ledger="$(get_watch_ledger_json "$serial")" || {
    log_watch "ledger of clone $serial unreadable; $(basename "$record") holds this tick"
    return 0
  }
  # an unreadable peer ledger reads as no peers this tick: fewer proofs label fewer peers,
  # the safe side, and the log names it rather than hide it
  peers="$(get_all_watch_ledger_peer_json 2>/dev/null)" || {
    log_watch "peer ledgers unreadable; no comment reads as a peer this tick"
    peers='[]'
  }
  [[ -n "$peers" ]] || peers='[]'
  diff="$(jq -n --slurpfile watch "$record" --slurpfile state "$state_file" \
    --argjson ledger "$ledger" --argjson peers "$peers" \
    '$state[0] + { watch: $watch[0], ledger: $ledger, peers: $peers }' | jq "$WATCH_DIFF_JQ")" || {
    log_watch "diff failed for $(basename "$record")"
    return 0
  }
  events="$(printf '%s' "$diff" | jq -c '.events')"
  end="$(printf '%s' "$diff" | jq -r '.prEnd // empty')"
  closed_by="$(jq -r '.closedBy // empty' "$state_file")"
  unwatched="$(jq -r '.checksUnwatched // ""' "$state_file")"

  # queue the alert first, then advance the cursors (F6, F7); a queue write that
  # does not land holds the cursors too, so the next tick queues it again
  text="$(as_watch_alert_text "$repo" "$pr" "$events" "$end" "$closed_by")"

  # checks github refused to show: the clone hears once what is not watched, and why (#1947)
  if [[ -n "$unwatched" && "$(jq -r '.checksUnwatchedTold // false' "$record")" != "true" ]]; then
    text="${text:+$text$'\n\n'}$(as_watch_checks_unwatched_text "$pr" "$unwatched")"
  fi
  if [[ -n "$text" ]] && ! set_watch_outbox_entry "$record" "$text"; then
    log_watch "outbox write failed for $(basename "$record") (cause above); cursors hold, so its alert is queued again next tick"
    return 0
  fi
  # .note = a write that does not land holds the cursors, so each such tick
  #         queues that alert once more: a repeat, never a drop (F6)
  get_watch_record_advanced "$record" "$(printf '%s' "$diff" | jq -c '.cursors')" "$end" "$unwatched" \
    | set_watch_record_if_same "$KEY_DIR" "$record" "$watch_id" \
    || log_watch "record write held (lock timed out, or the write faulted; cause above); $(basename "$record") cursors hold, so its alert repeats next tick"
}

# .what = a watch record with its cursors advanced, primed, and its end noted
# .note = checksUnwatchedTold stands while github refuses the checks, and clears once they
#         read again, so a later refusal is told again
get_watch_record_advanced() {
  local record="$1" cursors="$2" end="$3" unwatched="$4"
  jq --argjson cursors "$cursors" --arg prEnd "$end" --arg unwatched "$unwatched" \
    '.cursors = $cursors | .primed = true | .checksUnwatchedTold = ($unwatched != "") | if $prEnd != "" then .ended = $prEnd else . end' "$record"
}

# .what = note one more refused try on a held alert, and the refusal's cause
# .why  = under the key lock, and only if the entry still stands: the prompt hook
#         may have printed and removed it mid-send, and a write-back would revive it
set_watch_outbox_entry_held() {
  local entry="$1" tries="$2" cause="$3"
  take_watch_lock "$KEY_DIR" || { log_watch "lock timed out; $(basename "$entry") keeps its try count"; return 0; }
  if [[ -f "$entry" ]]; then
    jq --argjson tries "$tries" --arg cause "$cause" \
      '.tries = $tries | if $cause != "" then .cause = $cause else . end' "$entry" | set_watch_file_atomic "$entry"
  fi
  drop_watch_lock "$KEY_DIR"
}

# .what = the name of the in-memory variable that holds an outbox entry's next try tick
# .why  = bash 3 (macos) has no assoc array; one variable per entry, named from its file
as_watch_outbox_rest_var() {
  local base="${1##*/}"
  echo "WATCH_ENTRY_REST_${base//[^a-zA-Z0-9]/_}"
}

# .what = after a refused try, rest the entry: the gap doubles per try from the third, up to 32 ticks
# .why  = tries 1 and 2 retry at the next tick, so a brief busy screen costs naught; past
#         that, a screen that keeps its refusal costs one child per gap, not one per tick
# usage: set_watch_outbox_entry_rest <rest_var> <tries>
set_watch_outbox_entry_rest() {
  local rest_var="$1" tries="$2" step
  [[ $tries -ge 3 ]] || return 0
  step=$((tries - 2))
  [[ $step -gt 5 ]] && step=5
  printf -v "$rest_var" '%s' "$((TICKS_DONE + (1 << step)))"
}

# .what = deliver each outbox entry, oldest first; drop the watches whose clone died
# .why  = a refused alert waits for the clone, never forced (F8); oldest first
#         keeps the clone's read in the order events happened
# .note = a watch marked ended is deleted once its outbox is empty
set_watch_outbox_drained() {
  local entry stem record root serial watch_id text tries rc held="" held_cause="" rest_var
  # .note = the entries ride fd 4, so no read in the loop can drain them from stdin
  while IFS= read -r -u 4 entry; do
    [[ -f "$entry" ]] || continue
    # a held alert past its second refusal rests between tries (#1563): each try is a node
    # `clone say` child, and a screen that refused it refuses the same each tick. the rest
    # lives in memory, so a rested entry costs no read, and a restarted daemon tries each once
    rest_var="$(as_watch_outbox_rest_var "$entry")"
    [[ ${!rest_var:-0} -gt $TICKS_DONE ]] && continue
    stem="$(as_watch_record_stem_of_outbox_entry "$entry")"
    record="$(as_watch_record_path "$KEY_DIR" "$stem.json")"
    # an entry whose watch is gone has no clone to reach
    if [[ ! -f "$record" ]]; then
      rm -f "$entry"
      continue
    fi
    root="" serial="" watch_id=""
    IFS=$'\x1f' read -r root serial watch_id < <(get_watch_record_fields "$record" .repoRoot .cloneSerial .watchId)
    text="$(jq -r '.text' "$entry")"
    tries="$(jq -r '.tries' "$entry")"
    # a clone that held one alert this tick holds the rest too: its later alerts
    # wait in order, and a wedged clone costs one bound per tick, not one per alert
    if [[ $'\n'"$held"$'\n' == *$'\n'"$serial"$'\n'* ]]; then
      set_watch_outbox_entry_rest "$rest_var" "$((tries + 1))"
      set_watch_outbox_entry_held "$entry" "$((tries + 1))" "$held_cause"
      continue
    fi
    [[ "$tries" != "0" ]] && text="$(as_watch_alert_text_held "$text" "$tries")"
    rc=0
    send_watch_alert "$root" "$serial" "$text" || rc=$?
    # a long drain of slow clones is still a live daemon
    set_watch_heartbeat
    if [[ $rc -eq 0 ]]; then
      rm -f "$entry"
      continue
    fi
    if [[ $rc -eq 3 ]]; then
      log_watch "clone $serial is DEAD; drop $(basename "$record")"
      del_watch_record "$record" "$watch_id"
      continue
    fi
    held="$held"$'\n'"$serial"
    held_cause="$WATCH_SAY_CAUSE"
    tries=$((tries + 1))
    set_watch_outbox_entry_rest "$rest_var" "$tries"
    set_watch_outbox_entry_held "$entry" "$tries" "$held_cause"
    [[ $((tries % 10)) -eq 0 ]] && log_watch "alert for $stem held $tries tries"
  done 4< <(get_all_watch_outbox_entries)

  # a watch that ended leaves once its last alert is out
  while IFS= read -r record; do
    [[ -n "$record" ]] || continue
    # the life id is read before the ended mark, so a `set` that renews it after keeps its new life
    watch_id="$(jq -r '.watchId // ""' "$record")"
    is_watch_ended "$record" || continue
    stem="$(basename "$record" .json)"
    is_watch_outbox_empty "$stem" || continue
    log_watch "watch $stem ended ($(jq -r '.ended' "$record"))"
    del_watch_record "$record" "$watch_id"
  done < <(get_all_watch_records "$KEY_DIR")
  return 0
}

# .what = every outbox entry of this key, oldest first within each watch
# .note = an entry name is `<record stem>.<epoch>.<pid>.<random>.json`, so a byte sort
#         groups by watch, then orders each watch's entries by time; order across
#         watches is by name, which no alert relies on
get_all_watch_outbox_entries() {
  local entry
  for entry in "$(as_watch_outbox_dir "$KEY_DIR")/"*.json; do
    [[ -f "$entry" ]] && echo "$entry"
  done | LC_ALL=C sort
}

# .what = has this watch's pr merged or closed?
is_watch_ended() {
  [[ -n "$(jq -r '.ended // empty' "$1")" ]]
}

# .what = does this watch already hold an outbox entry with this exact text?
# .why  = an end that repeats (its mark missed the lock) must not queue its note twice
# usage: is_watch_outbox_text_held <record stem> <text>
is_watch_outbox_text_held() {
  local stem="$1" text="$2" entry
  while IFS= read -r entry; do
    [[ -n "$entry" ]] || continue
    [[ "$(jq -r '.text' "$entry" 2>/dev/null)" == "$text" ]] && return 0
  done < <(get_all_watch_outbox_entries_of_stem "$KEY_DIR" "$stem")
  return 1
}

# .what = does this watch hold no outbox entry?
is_watch_outbox_empty() {
  [[ -z "$(get_all_watch_outbox_entries_of_stem "$KEY_DIR" "$1")" ]]
}

# .what = read the token by the as-ehmpath walk: keyrack at each watched repo root that
#         stands, until one grants; else the box's ehmpath robot gh login, once
# .why  = the token is one per machine, but keyrack reads it through a repo's own
#         rhachet (R3); a root with no manifest, or an old rhachet, must not pause
#         every watch on the box while another root would grant. the robot login is one
#         per box, so it is read once, at the root whose keyrack status won
# sets: WATCH_TOKEN, WATCH_TOKEN_STATUS, WATCH_TOKEN_FAULT, WATCH_TOKEN_SOURCE, WATCH_TOKEN_ROOT
# .note = where none grants, the status a human can act on outranks a fault, and
#         `locked` outranks `absent` (a root with no manifest reads absent). a token github
#         refused, or a github that could not be asked, is one answer for every root: the
#         loop stops there
# .note = a keyrack token github refuses is a miss, so the robot login still serves and
#         the watch does not pause; where it too misses, the refusal stands as the pause
get_watch_token_of_any_root() {
  local root status="" fault="" from="" misses=""
  while IFS= read -r root; do
    [[ -n "$root" && -d "$root" ]] || continue
    [[ -n "$from" ]] || from="$root"
    get_watch_token "$root" as-ehmpath-via-keyrack
    set_watch_heartbeat
    if [[ "$WATCH_TOKEN_STATUS" == "granted" ]]; then
      WATCH_TOKEN_ROOT="$root"
      return 0
    fi
    if [[ "$(as_watch_token_status_rank "$WATCH_TOKEN_STATUS")" -gt "$(as_watch_token_status_rank "$status")" ]]; then
      status="$WATCH_TOKEN_STATUS"
      fault="$WATCH_TOKEN_FAULT"
      misses="$WATCH_TOKEN_MISS"
      from="$root"
    fi
    [[ "$WATCH_TOKEN_STATUS" == "refused" || "$WATCH_TOKEN_FAULT" == *"github could not be asked"* ]] && break
  done < <(get_all_watch_repo_roots)
  WATCH_TOKEN_ROOT="$from"

  # no watched repo root stands: no spot can be read
  if [[ -z "$from" ]]; then
    set_watch_token_none fault "no watched repo root stands" ""
    return 0
  fi

  # github could not be asked: the robot login spot would meet the same wall
  if [[ "$status" == "fault" && "$fault" == *"github could not be asked"* ]]; then
    set_watch_token_none fault "$fault" "$misses"
    return 0
  fi

  # keyrack paid naught: the box's robot gh login serves, else the keyrack status stands
  get_watch_token "$from" as-ehmpath-via-ambient
  set_watch_heartbeat
  [[ "$WATCH_TOKEN_STATUS" == "granted" ]] && return 0
  set_watch_token_none "${status:-fault}" "$fault" "${misses:+$misses$'\n'}$WATCH_TOKEN_MISS"
  return 0
}

# .what = set the token state of a walk that paid naught, and log its miss lines once
# usage: set_watch_token_none <status> <fault> <miss lines>
set_watch_token_none() {
  local line
  WATCH_TOKEN=""
  WATCH_TOKEN_SOURCE=""
  WATCH_TOKEN_STATUS="$1"
  WATCH_TOKEN_FAULT="$2"
  WATCH_TOKEN_MISS="$3"
  while IFS= read -r line; do
    [[ -n "$line" ]] && log_watch "token walk: $line"
  done <<<"$3"
  return 0
}

# .what = log the spot the token came from, once per change
# .why  = a daemon on the robot gh login reads as a different identity than the keyrack
#         token; the log names which, so a 401 or a quota is traced to its spot
WATCH_TOKEN_SOURCE_LOGGED=""
set_watch_token_source_logged() {
  [[ "$WATCH_TOKEN_SOURCE" == "$WATCH_TOKEN_SOURCE_LOGGED" ]] && return 0
  WATCH_TOKEN_SOURCE_LOGGED="$WATCH_TOKEN_SOURCE"
  [[ "$WATCH_TOKEN_SOURCE" == "ambient" ]] \
    && log_watch "token: the box's ehmpath robot gh login (keyrack paid naught), held until github refuses it" \
    && return 0
  log_watch "token: keyrack $WATCH_TOKEN_SLUG (held until github refuses it)"
}

# .what = how well one token status tells a human what to do; higher wins
# .note = a refusal names the one fix that helps (a fresh token), so it wins over all
as_watch_token_status_rank() {
  case "$1" in
    refused) echo 5 ;;
    locked) echo 4 ;;
    blocked) echo 3 ;;
    absent) echo 2 ;;
    fault) echo 1 ;;
    *) echo 0 ;;
  esac
}

# .what = every live repo|pr pair of this key, once each
# .why  = one github read per pr per tick serves every watch on it
get_all_watched_repo_prs() {
  local record
  while IFS= read -r record; do
    [[ -n "$record" ]] && jq -r 'select((.ended // "") == "") | "\(.repo)|\(.pr)"' "$record"
  done < <(get_all_watch_records "$KEY_DIR") | sort -u
}

# .what = every live watch record of one repo#pr
get_all_watch_records_of_pr() {
  local repo="$1" pr="$2" record
  while IFS= read -r record; do
    [[ -n "$record" ]] || continue
    [[ "$(jq -r --arg repo "$repo" --argjson pr "$pr" \
      '(.repo == $repo) and (.pr == $pr) and ((.ended // "") == "")' "$record")" == "true" ]] && echo "$record"
  done < <(get_all_watch_records "$KEY_DIR")
  return 0
}

# .what = is any live watch of this pr not yet primed?
# .why  = a fresh watch reads its pr at the next tick, whatever the pr's cadence
is_watch_pr_unprimed() {
  local repo="$1" pr="$2" record
  while IFS= read -r record; do
    [[ -n "$record" && "$(jq -r '.primed // false' "$record")" != "true" ]] && return 0
  done < <(get_all_watch_records_of_pr "$repo" "$pr")
  return 1
}

# .what = end each live watch of a pr: queue its note, then mark it ended
# .why  = the note lands before the mark, so a crash between the two never loses it (F6);
#         the drain deletes the record once the note is out
# .note = a mark that misses its lock leaves the watch live, so the next tick ends it
#         again; a note still held in the outbox is not queued twice, though one the
#         drain already sent may queue once more (the one-write end closes that window)
# usage: set_watch_records_of_pr_ended <repo> <pr> <end> <note text>
set_watch_records_of_pr_ended() {
  local repo="$1" pr="$2" end="$3" text="$4" record watch_id
  while IFS= read -r -u 4 record; do
    [[ -n "$record" ]] || continue
    watch_id="$(jq -r '.watchId // ""' "$record")"
    is_watch_outbox_text_held "$(basename "$record" .json)" "$text" \
      || set_watch_outbox_entry "$record" "$text" || continue
    jq --arg end "$end" '.ended = $end' "$record" | set_watch_record_if_same "$KEY_DIR" "$record" "$watch_id" \
      || log_watch "record write held; $(basename "$record") ends next tick"
  done 4< <(get_all_watch_records_of_pr "$repo" "$pr")
}

# .what = end each watch of a pr idle past the ttl; tell its clone how to rewatch
# .why  = a pr with no change for a week holds a poll for naught; its watch ends,
#         and the drain deletes it once the note is out, so the daemon can reach zero
# .note = a pr whose reads faulted for the whole ttl was never quiet, only unread: its note
#         says so, and names the last fault. a fault younger than the ttl leaves the quiet note
set_watch_idle_ended() {
  local repo="$1" pr="$2" fault_file cause since
  fault_file="$(get_watch_pr_cache_dir "$repo" "$pr")/read.fault"
  since="$(jq -r '.since // empty' "$fault_file" 2>/dev/null || echo "")"
  if [[ "$since" =~ ^[0-9]+$ ]] && [[ $(( $(get_watch_epoch_now) - since )) -ge $WATCH_IDLE_TTL_SECONDS ]]; then
    cause="$(jq -r '.cause // "no cause given"' "$fault_file" 2>/dev/null || echo "no cause given")"
    log_watch "$repo#$pr had no good read in ${WATCH_IDLE_TTL_SECONDS}s; its watches end"
    set_watch_records_of_pr_ended "$repo" "$pr" idle "$(as_watch_closure_text "$pr" dark "$cause")"
    return 0
  fi
  log_watch "$repo#$pr had no change in ${WATCH_IDLE_TTL_SECONDS}s; its watches end"
  set_watch_records_of_pr_ended "$repo" "$pr" idle "$(as_watch_closure_text "$pr" idle "")"
}

# .what = end each watch of a pr whose pull answers 404; tell its clone why, and how to rewatch
# .why  = a gone pr (or one this token cannot see) never primes and never idles, so it
#         would read every tick for the life of the box; its watch ends, and the drain
#         deletes it once the note is out, so the daemon can reach zero
# .note = the note names the token that got the 404: under the robot gh login, the likely
#         cause is that login's reach, and the fix is the keyrack unlock
set_watch_gone_ended() {
  local repo="$1" pr="$2"
  log_watch "$repo#$pr answers 404 to the $(as_watch_token_source_label) token; its watches end"
  set_watch_records_of_pr_ended "$repo" "$pr" gone "$(as_watch_closure_text "$pr" gone "$WATCH_TOKEN_SOURCE")"
}

# .what = hold a token for this tick's reads: the one already held, else one fresh keyrack read
# .why  = a granted token serves until github refuses it, so a live daemon reads keyrack
#         once per daemon life, never once per tick (S1). it reads once more when github
#         says the held token is stale (is_watch_token_retry_owed)
# returns: 0 a token is held · 1 none is: the pause or the fault clock is set, its notes queued
# .note = a keyrack fault is no token state: it holds the tick and never pauses (A37)
gen_watch_token_held() {
  [[ -n "$WATCH_TOKEN" ]] && return 0
  get_watch_token_of_any_root
  if [[ "$WATCH_TOKEN_STATUS" == "fault" ]]; then
    WATCH_TOKEN=""
    log_watch "token read faulted: ${WATCH_TOKEN_FAULT:-no reply}; reads hold this tick"
    set_watch_outage tokenfault as_watch_token_fault_text "$WATCH_TOKEN_FAULT" "${WATCH_TOKEN_ROOT:-<a watched repo root>}"
    return 1
  fi
  # a keyrack fault that ends frees every gap it grew
  if [[ -f "$KEY_DIR/daemon.tokenfault" ]]; then
    del_watch_outage tokenfault "token read answers again"
    set_watch_all_prs_due
  fi
  # a token github refused, with no robot login to fall to, is the expired pause
  if [[ "$WATCH_TOKEN_STATUS" == "refused" ]]; then
    WATCH_TOKEN=""
    set_watch_paused "expired"
    return 1
  fi
  if [[ "$WATCH_TOKEN_STATUS" != "granted" ]]; then
    WATCH_TOKEN=""
    set_watch_paused "$WATCH_TOKEN_STATUS"
    return 1
  fi
  set_watch_token_source_logged
  return 0
}

# .what = does this read's answer owe one fresh walk and one retry?
# .why  = a 401 means the held token died at its hour, or was revoked; the fresh walk
#         asks github of the keyrack token, and falls to the robot login where it is
#         refused. a 404 to the held robot login may be that login's reach, while keyrack
#         may now grant its token; so a rewatch after an unlock is served, not ended again
# usage: is_watch_token_retry_owed <rc>
is_watch_token_retry_owed() {
  [[ "$1" -eq 3 ]] && return 0
  [[ "$1" -eq 6 && "$WATCH_TOKEN_SOURCE" != "keyrack" ]]
}

# .what = the http status a token retry answers to (401 or 404), for the log
as_watch_token_retry_status() {
  [[ "$1" -eq 3 ]] && { echo 401; return 0; }
  echo 404
}

# .what = the held token's name as the notes say it: robot gh login, or keyrack
as_watch_token_source_label() {
  [[ "$WATCH_TOKEN_SOURCE" == "ambient" ]] && { echo "robot gh login"; return 0; }
  echo keyrack
}

# .what = read one pr's state; its fault lines reach the log, and its last one is kept as the cause
# .why  = a 401 earns a second read in the same tick; both reads log and keep their cause
#         the same way, so the retry adds no second copy of the err-file loop
# sets: WATCH_READ_CAUSE
# returns: the rc of get_watch_pr_state
WATCH_READ_CAUSE=""
get_watch_pr_state_logged() {
  local repo="$1" pr="$2" state_file="$3" err_file line rc=0
  err_file="$(mktemp)"
  get_watch_pr_state "$repo" "$pr" "$state_file" 2>"$err_file" || rc=$?
  # the read's fault lines reach the log through log_watch, so a repeat stays quiet
  while IFS= read -r line; do
    [[ -n "$line" ]] && log_watch "$line"
  done <"$err_file"
  WATCH_READ_CAUSE="$(as_watch_last_text_line <"$err_file" 2>/dev/null || echo "")"
  rm -f "$err_file"
  return $rc
}

# .what = are the daemon's github reads held right now? a pause, or a keyrack fault
# .why  = a pr the daemon cannot read is neither quiet nor owed a bypass; the idle end
#         and the unprimed bypass read this one rule, so neither can drift from the other
is_watch_read_held() {
  [[ -f "$KEY_DIR/daemon.paused" || -f "$KEY_DIR/daemon.tokenfault" ]]
}

# .what = does this pr's last read hold a fault?
is_watch_pr_read_faulted() {
  [[ -f "$(get_watch_pr_cache_dir "$1" "$2")/read.fault" ]]
}

# .what = make every watched pr due at the next tick; each idle clock stays
# .why  = a gap that grew while the daemon could not read (a pause, a keyrack fault)
#         says naught of any pr's own quiet, so once reads resume each pr reads at once
set_watch_all_prs_due() {
  local repo pr
  while IFS='|' read -r repo pr; do
    [[ -n "$repo" ]] && set_watch_pr_due "$KEY_DIR" "$repo" "$pr"
  done < <(get_all_watched_repo_prs)
  return 0
}

# .what = may this pr skip its poll gap, since one of its watches is not yet primed?
# .why  = a fresh watch reads at the next tick whatever the pr's cadence; but a pr whose
#         reads fault, or a daemon whose reads are held, would then read every tick
#         forever, so the gap holds for those
is_watch_pr_unprimed_and_readable() {
  local repo="$1" pr="$2"
  is_watch_read_held && return 1
  is_watch_pr_read_faulted "$repo" "$pr" && return 1
  is_watch_pr_unprimed "$repo" "$pr"
}

# .what = take one watch from an older key into this one, its held alerts with it
# .why  = under the old key's lock, so the old daemon cannot write it back mid-move;
#         the cursors ride along, so no event re-alerts (case=14)
set_watch_record_stolen() {
  local record="$1" root="$2" slug="$3" watch_id="$4" old_dir target outbox entry
  old_dir="$(as_watch_key_dir_of_record "$record")"
  target="$(as_watch_record_path "$KEY_DIR" "$(basename "$record")")"
  outbox="$(as_watch_outbox_dir "$KEY_DIR")"
  take_watch_lock "$old_dir" || { log_watch "lock of $old_dir timed out; steal waits a tick"; return 0; }
  # the old life left, or was renewed, since this tick read it: leave it be
  if [[ ! -f "$record" || "$(jq -r '.watchId // ""' "$record" 2>/dev/null)" != "$watch_id" ]]; then
    drop_watch_lock "$old_dir"
    return 0
  fi
  # one key per watch (F9): a twin here already holds it, so the old one only leaves
  if [[ ! -f "$target" ]]; then
    as_watch_record_stolen "$record" "$root" "$slug" | set_watch_file_atomic "$target" \
      || { drop_watch_lock "$old_dir"; log_watch "steal of $(basename "$record") failed to write; it stays"; return 0; }
    mkdir -p "$outbox"
    while IFS= read -r entry; do
      [[ -n "$entry" ]] && mv "$entry" "$outbox/"
    done < <(get_all_watch_outbox_entries_of_record "$record")
  fi
  rm -f "$record"
  drop_watch_lock "$old_dir"
  log_watch "took $(basename "$record") from v$(as_watch_key_from_dir "$old_dir"): its root runs v$KEY now"
}

# .what = take every watch an older key holds that this key would serve; reap the ones no clone can reach
# .why  = an upgrade moves its clones at once, not at each clone's next `set`; the
#         old daemon drops to zero watches and exits. an ended record rides along, so
#         its held closure note still goes out. a record whose repo root is gone has
#         no clone to reach, and no daemon of any key would ever take it: it leaves
# .note = "this key would serve it" is `is_watch_record_servable_by_key`, the rule the
#         SessionStart hook counts by, so a record the hook spawned a daemon for is a
#         record this pass takes
# .note = one daemon per box (#1563): a key dir whose daemon is older than this one hands over
#         every watch, not only the servable ones, and its daemon is then retired by
#         stop_watch_daemon_pid; the root-gone reap and the unreadable hold still come first
set_watch_records_stolen() {
  local dir record root slug watch_id other older
  # each pass reads each root's key afresh, once
  WATCH_ROOT_KEY_MEMO=""
  while IFS= read -r dir; do
    [[ -n "$dir" && "$dir" != "$KEY_DIR" ]] || continue
    other="$(as_watch_key_from_dir "$dir")"
    # a dir with no record and no daemon needs no judgment
    if ! has_watch_records_in "$dir" && [[ ! -f "$dir/daemon.pid" ]]; then
      continue
    fi
    older=false
    is_watch_key_older "$other" "$dir" && older=true
    while IFS= read -r record; do
      [[ -n "$record" ]] || continue
      root="" slug="" watch_id=""
      IFS=$'\x1f' read -r root slug watch_id < <(get_watch_record_fields "$record" .repoRoot .cloneSlug .watchId)
      # a record that will not parse, or names no root, is no proof its root is gone: it stays, for a human
      if [[ -z "$root" ]]; then
        log_watch "record unreadable or names no repo root; $(basename "$record") stays in v$(as_watch_key_from_dir "$dir")"
        continue
      fi
      if [[ ! -d "$root" ]]; then
        log_watch "repo root gone ($root); reap $(basename "$record") from v$(as_watch_key_from_dir "$dir")"
        del_watch_record_locked "$record" "$watch_id" \
          || log_watch "lock of $dir timed out; $(basename "$record") stays until the next tick"
        continue
      fi
      [[ "$older" == true ]] || is_watch_record_servable_by_key "$record" "$KEY" || continue
      set_watch_record_stolen "$record" "$root" "$slug" "$watch_id"
    done < <(get_all_watch_records "$dir")
    # an older daemon left with no record is retired: one daemon per box
    [[ "$older" == true ]] && set_watch_daemon_retired_if_idle "$dir" "$other"
  done < <(get_all_watch_key_dirs)
  return 0
}

# .what = stop the daemon of an older key dir once it holds no watch, and clear its pid record
# .why  = an older daemon with zero watches would exit at its own next tick, but a daemon of
#         older code may never run that exit; four such daemons held one box at 212 births in 10s
# .note = stop_watch_daemon_pid signals only a pid the probe proves is that key's daemon (F11)
set_watch_daemon_retired_if_idle() {
  local dir="$1" key="$2" pid
  has_watch_records_in "$dir" && return 0
  pid="$(get_watch_daemon_pid "$dir")"
  [[ -n "$pid" ]] || return 0
  is_watch_daemon_pid "$pid" "$key" || return 0
  log_watch "retire daemon pid $pid of v$key: its watches are taken"
  stop_watch_daemon_pid "$pid" "$key"
  take_watch_lock "$dir" || { log_watch "lock of $dir timed out; its pid record clears next tick"; return 0; }
  [[ "$(get_watch_daemon_pid "$dir")" == "$pid" ]] && rm -f "$dir/daemon.pid"
  drop_watch_lock "$dir"
  return 0
}

# .what = is the daemon of another key older than this one? 0 yes (this one takes over) · 1 no
# .why  = one daemon per box: the newer takes the watches of the older, and the older exits.
#         order: a dev build (0.0.0) outranks a release; else the higher version; at one
#         version, the later boot. a key with no live daemon is older than any
# .note = a pid that `ps` cannot name counts as live (F11), so the order decides
# usage: is_watch_key_older <other_key> <other_key_dir>
is_watch_key_older() {
  local other="$1" other_dir="$2" pid rc=0 other_ver="${1%%+*}" mine_ver="${KEY%%+*}" top boot_other boot_mine
  pid="$(get_watch_daemon_pid "$other_dir")"
  [[ -n "$pid" ]] || return 0
  is_watch_daemon_pid "$pid" "$other" || rc=$?
  [[ $rc -eq 1 ]] && return 0
  if [[ "$other_ver" != "$mine_ver" ]]; then
    [[ "$other_ver" == "0.0.0" ]] && return 1
    [[ "$mine_ver" == "0.0.0" ]] && return 0
    top="$(printf '%s\n%s\n' "$other_ver" "$mine_ver" | LC_ALL=C sort -V | tail -n1)"
    [[ "$top" == "$mine_ver" ]]
    return
  fi
  boot_other="$(jq -r '.bootedAt // ""' "$other_dir/daemon.pid" 2>/dev/null)"
  boot_mine="$(jq -r '.bootedAt // ""' "$KEY_DIR/daemon.pid" 2>/dev/null)"
  [[ "$boot_other" < "$boot_mine" ]]
}

# .what = does one key dir hold any watch record? no fork
has_watch_records_in() {
  local file
  for file in "$1/watches"/*.json; do
    [[ -f "$file" ]] && return 0
  done
  return 1
}

######################################################################
# the tick
######################################################################

# .what = one tick: heartbeat, clone probe, token, one read per pr, alerts, outbox
# .why  = the whole of the daemon's work; the loop below only paces it
run_watch_tick() {
  set_watch_heartbeat
  [[ $(( $(get_watch_epoch_now) - WATCH_LOG_CAPPED_AT )) -ge 86400 ]] && set_watch_log_capped
  set_watch_records_stolen
  exit_watch_daemon_if_idle
  del_watch_records_of_dead_clones
  exit_watch_daemon_if_idle

  # a rate limit holds every read until it lifts; held alerts still go out
  if is_watch_backoff_live; then
    set_watch_outbox_drained
    return 0
  fi

  # one github read per due pr, shared by its watchers
  # .note = the token is read only here, at the first due read with none held, and then
  #         held: a tick with no due pr reads neither keyrack nor github (S1)
  # .note = a pause lifts only once github accepts the token; a granted keyrack
  #         read alone would lift a 401 pause each tick, and re-alert it (F7)
  # .note = the pairs ride fd 3, so no read in the loop can drain them from stdin
  # .note = the box-wide outage clock runs only while no read of the tick gets a reply;
  #         a pr dark alone keeps its own clock (read.fault), so a good read of another
  #         pr cannot clear it
  local repo pr state_file cause rc record reads_ok=0 reads_down=0 prs_down=() token_absent=false token_fresh=false token_prior=""
  while IFS='|' read -r -u 3 repo pr; do
    [[ -n "$repo" ]] || continue
    # a pr with no change past the ttl ends its watches; a quiet pr waits its gap
    # .note = no idle end while reads are held: a pr the daemon could not read was not quiet
    if ! is_watch_read_held && is_watch_pr_idle "$KEY_DIR" "$repo" "$pr"; then
      set_watch_idle_ended "$repo" "$pr"
      continue
    fi
    is_watch_pr_due "$KEY_DIR" "$repo" "$pr" || is_watch_pr_unprimed_and_readable "$repo" "$pr" || continue

    # no token to be had this tick: the due pr waits a longer gap, and keyrack is asked once per tick at most
    [[ -n "$WATCH_TOKEN" ]] || token_fresh=true
    if [[ "$token_absent" == true ]] || ! gen_watch_token_held; then
      token_absent=true
      set_watch_pr_cadence_held "$KEY_DIR" "$repo" "$pr"
      continue
    fi

    state_file="$(mktemp)"
    rc=0
    get_watch_pr_state_logged "$repo" "$pr" "$state_file" || rc=$?

    # the held token may be stale: one fresh walk, which prefers the keyrack token and falls
    # to the robot gh login where github refuses it, and one retry. a token read fresh this
    # tick earns no second walk, and a walk that hands back the same token earns no retry:
    # github would answer it the same
    if [[ "$token_fresh" == false ]] && is_watch_token_retry_owed "$rc"; then
      log_watch "github answered $(as_watch_token_retry_status "$rc") to the held $(as_watch_token_source_label) token; one fresh walk, one retry"
      token_prior="$WATCH_TOKEN"
      WATCH_TOKEN=""
      token_fresh=true
      if ! gen_watch_token_held; then
        rm -f "$state_file"
        token_absent=true
        set_watch_pr_cadence_held "$KEY_DIR" "$repo" "$pr"
        continue
      fi
      if [[ "$WATCH_TOKEN" != "$token_prior" ]]; then
        rc=0
        get_watch_pr_state_logged "$repo" "$pr" "$state_file" || rc=$?
      fi
    fi
    cause="$WATCH_READ_CAUSE"

    # refused again, with a fresh token: a pause a human must lift
    if [[ $rc -eq 3 ]]; then
      rm -f "$state_file"
      WATCH_TOKEN=""
      token_absent=true
      set_watch_paused "expired"
      set_watch_pr_cadence_held "$KEY_DIR" "$repo" "$pr"
      continue
    fi
    if [[ $rc -eq 4 ]]; then
      rm -f "$state_file"
      set_watch_backoff "$(get_watch_pr_cache_dir "$repo" "$pr")"
      set_watch_outbox_drained
      return 0
    fi
    # no reply, or a 5xx: cursors hold, the gap doubles, and the idle clock runs, so a pr
    # that never answers waits a longer gap each tick and ends at the idle ttl
    if [[ $rc -eq 5 ]]; then
      log_watch "github unreachable for $repo#$pr; cursors hold"
      rm -f "$state_file"
      set_watch_pr_read_fault "$repo" "$pr" 5 "${cause:0:200}"
      set_watch_pr_cadence_faulted "$KEY_DIR" "$repo" "$pr"
      reads_down=$((reads_down + 1))
      prs_down+=("$repo|$pr")
      continue
    fi
    # the pull answers 404: gone, or hidden from this token. its watches end;
    # the gap is held too, so a mark that fails to land waits its gap, not every tick
    # a 404 proves github accepts the token, so it lifts a pause as a good read does
    if [[ $rc -eq 6 ]]; then
      rm -f "$state_file"
      reads_ok=$((reads_ok + 1))
      del_watch_paused
      set_watch_gone_ended "$repo" "$pr"
      set_watch_pr_cadence_held "$KEY_DIR" "$repo" "$pr"
      continue
    fi
    # any other fault: cursors hold, the gap doubles, and the idle clock runs
    if [[ $rc -ne 0 ]]; then
      log_watch "read of $repo#$pr failed; cursors hold"
      rm -f "$state_file"
      set_watch_pr_read_fault "$repo" "$pr" "$rc" "${cause:0:200}"
      set_watch_pr_cadence_faulted "$KEY_DIR" "$repo" "$pr"
      continue
    fi
    reads_ok=$((reads_ok + 1))
    del_watch_paused
    # a read that answers after faults snaps the gap back: the gap the faults grew says naught of the pr
    is_watch_pr_read_faulted "$repo" "$pr" && set_watch_pr_due "$KEY_DIR" "$repo" "$pr"
    del_watch_pr_read_fault "$repo" "$pr"
    while IFS= read -r -u 4 record; do
      [[ -n "$record" ]] && set_watch_alert_for_record "$record" "$state_file"
    done 4< <(get_all_watch_records_of_pr "$repo" "$pr")
    set_watch_pr_cadence "$KEY_DIR" "$repo" "$pr" "$state_file"
    rm -f "$state_file"
    set_watch_heartbeat
  done 3< <(get_all_watched_repo_prs)

  # no reply at all this tick: github itself is down, one note per clone; any reply
  # ends that outage, and each pr still dark then speaks to its own watchers
  [[ $reads_down -gt 0 && $reads_ok -eq 0 ]] && set_watch_unreachable
  if [[ $reads_ok -gt 0 ]]; then
    # the first reply after a box-wide outage frees every gap the outage grew
    [[ -f "$KEY_DIR/daemon.unreachable" ]] && set_watch_all_prs_due
    del_watch_unreachable
    local one
    for one in "${prs_down[@]+"${prs_down[@]}"}"; do
      set_watch_pr_outage_notes "${one%%|*}" "${one#*|}"
    done
  fi

  set_watch_outbox_drained
}

# .note = the sleep runs in the background and is awaited, so a TERM lands at
#         once rather than after the sleep ends
# .note = daemon.ticks counts each tick done, so a reader can await whole ticks
TICKS_DONE=0
while true; do
  run_watch_tick
  TICKS_DONE=$((TICKS_DONE + 1))
  echo "$TICKS_DONE" | set_watch_file_atomic "$KEY_DIR/daemon.ticks"
  sleep "$WATCH_TICK_SECONDS" &
  wait $! || true
done
