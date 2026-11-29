#!/usr/bin/env bash
######################################################################
# .what = Stop hook: hand this clone each pr-watch alert the daemon owes it,
#         oldest first, once, then clear it
#
# .why  = `clone say` refuses some clones for good (a screen it cannot
#         read: a 0x0 pty, a detached host with no tty); the daemon keeps
#         their alerts in its outbox and retries each tick, so with no other
#         door the clone never hears them. at its next stop it does
#
# .note = a Stop hook, not a prompt hook: a prompt hook runs on every prompt
#         for this rare case; a stop is far less frequent, and exit 2 makes
#         the clone read the alerts before it idles
#
# guarantee:
#   ✔ silent, exit 0, no process started, where naught is owed or the
#     session carries no clone serial: a builtin glob decides before any source
#   ✔ prints only alerts the daemon tried and was refused (tries > 0),
#     so it never races a say the daemon has not yet made
#   ✔ prints and clears each under its key's lock, so an alert prints once;
#     a say in flight as the hook runs may land too: a repeat, never a drop
#   ✔ exit 2 where an alert printed, so the clone reads it; the next stop
#     finds naught and exits 0, so a stop never loops
#   ✔ a skill that will not load, or a busy lock, is named and exits 0:
#     the alerts stay in the outbox for the next stop
######################################################################

set -uo pipefail

# write one block to both streams (rule.require.skill-output-streams); fails if either write fails
emit_both() {
  printf '%s\n' "$1" && printf '%s\n' "$1" >&2
}

# only an enrolled clone has watches
SERIAL="${RHACHET_CLONE_SERIAL:-}"
[[ -n "$SERIAL" ]] || exit 0

# fast exit: no outbox entry for this clone in any key dir; builtins only
WATCH_ROOT="$HOME/.rhachet/storage/repo=ehmpathy/role=mechanic/skill=git.pull.watch"
shopt -s nullglob
OWED_CANDIDATES=("$WATCH_ROOT"/v=*/outbox/*".clone=$SERIAL".*.json)
shopt -u nullglob
[[ ${#OWED_CANDIDATES[@]} -gt 0 ]] || exit 0

HOOK_DIR="${BASH_SOURCE[0]%/*}"
[[ "$HOOK_DIR" == "${BASH_SOURCE[0]}" ]] && HOOK_DIR="."
# the physical path of the package root, so a fault names the skill dir with no `../../`
# segment, even where the skill dir itself is absent
PKG_DIR="$(cd -P "$HOOK_DIR/../.." 2>/dev/null && pwd || echo "$HOOK_DIR/../..")"
WATCH_DIR="$PKG_DIR/skills/git.pull.watch"

# .what = the fault block of this hook, in the shape every git.pull.watch verb uses:
#         the 🐢 vibe, the 🐚 root, the 💥 header, then its detail nested below
# .why  = one skill family reads one way; the header is built here, not in the
#         operations file, so it prints even when that file is the one that would not load
# usage: as_hook_fault_block <message> <detail>
as_hook_fault_block() {
  printf '%s\n' "🐢 bummer dude..." "" "🐚 stop.git-pull-watch-owed" \
    "   └─ 💥 MalfunctionError: $1" "      └─ $2"
}

# shellcheck source=../../skills/git.pull.watch/git.pull.watch.operations.sh
source "$WATCH_DIR/git.pull.watch.operations.sh" 2>/dev/null || {
  emit_both "$(as_hook_fault_block "${0##*/} could not load $WATCH_DIR/git.pull.watch.operations.sh" "owed pr-watch alerts wait in the outbox")

🥥 did you know?
   ├─ the alerts stay in the outbox; the next stop after a repair brings them
   └─ ask your human to run rhx init at the repo root, in their own shell" || true
  exit 0
}

# .what = this clone's owed alerts in one key dir: the daemon tried each and was refused
get_all_watch_outbox_entries_owed_of_clone() {
  local key_dir="$1" entry
  for entry in "$(as_watch_outbox_dir "$key_dir")"/*".clone=$SERIAL".*.json; do
    [[ -f "$entry" ]] || continue
    [[ "$(jq -r '.tries // 0' "$entry" 2>/dev/null || echo 0)" != "0" ]] && echo "$entry"
  done
  return 0
}

# .what = print and clear this clone's owed alerts in one key dir, under its lock
# .note = sets PRINTED=true when an alert printed; a lock that will not come
#         leaves the alerts in the outbox, and the next stop tries again
PRINTED=false
set_watch_outbox_printed_of_key() {
  local key_dir="$1" entry text tries cause block
  [[ -n "$(get_all_watch_outbox_entries_owed_of_clone "$key_dir")" ]] || return 0
  take_watch_lock "$key_dir" || {
    emit_both "🐢 pr watch: alerts wait for you under v$(as_watch_key_from_dir "$key_dir"); its lock is busy, so the next stop brings them" || true
    return 0
  }
  while IFS= read -r entry; do
    [[ -n "$entry" ]] || continue
    # read the entry in the main shell: a read that faults leaves the alert for the next stop, never a drop
    meta="$(jq -r '[(.tries // 0), (.cause // "no cause given")] | @tsv' "$entry")" \
      && text="$(jq -er '.text | select(type == "string" and length > 0)' "$entry")" || {
      emit_both "$(as_hook_fault_block "${0##*/} could not read the owed alert $entry" "it stays in the outbox for the next stop")" || true
      continue
    }
    IFS=$'\t' read -r tries cause <<< "$meta"
    # mark the alert's first 🐚 line with why it waited
    block="$(printf '%s\n' "$text" | awk -v mark=" (held $tries ticks; clone say refused: $cause)" \
      '!done && /^🐚 / { print $0 mark; done = 1; next } { print }')" || continue
    # clear the entry only once its text reached both streams: a print that fails leaves it for
    # the next stop, a repeat at worst, never a drop
    # a blank line parts one alert from the next, never trails the last
    [[ "$PRINTED" == true ]] && block=$'\n'"$block"
    emit_both "$block" || continue
    rm -f "$entry"
    PRINTED=true
  done < <(get_all_watch_outbox_entries_owed_of_clone "$key_dir")
  drop_watch_lock "$key_dir"
}

# every key: an older daemon may still owe an alert to this clone
while IFS= read -r KEY_DIR; do
  [[ -n "$KEY_DIR" ]] && set_watch_outbox_printed_of_key "$KEY_DIR"
done < <(get_all_watch_key_dirs 2>/dev/null)

[[ "$PRINTED" == true ]] && exit 2
exit 0
