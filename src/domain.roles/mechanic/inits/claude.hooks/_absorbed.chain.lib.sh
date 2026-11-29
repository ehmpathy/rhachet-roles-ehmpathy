#!/usr/bin/env bash
######################################################################
# .what = run the checks a merged hook absorbed, each on the same payload, then merge their
#         verdicts as hooks.dispatch merges separate rules; exits with the merged code
#
# .why  = a merged hook (check-permissions, forbid-on-write) proves a clean call in-process; on
#         doubt it owes the verdict the separate hooks gave, byte for byte. one merge rule, here,
#         for every merged hook
#
# inputs (globals):
#   ABSORBED_CHAIN_HOOKS  the absorbed hook paths, in the order the manifest ran them
#   ABSORBED_CHAIN_SELF   the merged hook's own body to run last (head off), or empty
#   ABSORBED_CHAIN_STDIN  the payload
#   ABSORBED_CHAIN_LABEL  the hook name the malfunction lines name
#   ABSORBED_CHAIN_STARTED_AT  (optional) the merged hook's start, epoch seconds
#   ABSORBED_CHAIN_DEADLINE    (optional) seconds past the start by which every check must begin
#   $@                    args for the self body
#
# guarantee:
#   - a block wins: every blocker's stderr, in order, then any crash's stderr; exit 2
#   - else a json decision (stdout that opens with `{`) is the whole stdout; exit 0
#   - else a crash: its stderr; its code (the merged hook's trap then keeps the call closed)
#   - else every stdout, in order; exit 0
#   - an absent absorbed hook blocks, loud
#   - with a window given: no check begins past the deadline, and an absorbed check runs under a
#     bound of the window left (`timeout`, else a pure-bash watchdog); a spent window blocks, loud
#
# 🔴 .note = the harness kills a PreToolUse hook at its registered timeout, and claude code reads a
#            killed PreToolUse hook as a permit. the absorbed checks once each had a window of their
#            own; merged, they share one, so the chain must stop itself before the harness does
#
# .note = sourced, never run. it runs only on the doubt path, so its forks (mktemp, rm) and
#         its parse cost a clean call naught
######################################################################

# the seconds of the chain's window left; empty when no window was given
# .note = printf %()T reads the clock in-shell, at zero forks
get_chain_window_left() {
  CHAIN_WINDOW_LEFT=""
  [[ "${ABSORBED_CHAIN_STARTED_AT:-}" =~ ^[0-9]{1,18}$ && "${ABSORBED_CHAIN_DEADLINE:-}" =~ ^[0-9]{1,3}$ ]] || return 0
  local now
  printf -v now '%(%s)T' -1
  CHAIN_WINDOW_LEFT=$(( ABSORBED_CHAIN_DEADLINE - (now - ABSORBED_CHAIN_STARTED_AT) ))
}

# .what = print one of the chain's own malfunction lines to stdout and stderr
# .why  = a fault of the chain itself is no absorbed check's verdict, so it owes both streams
#         (rule.require.skill-output-streams); it exits 2, where the harness reads no stdout
emit_chain_fault() {
  printf '%s\n' "$1"
  printf '%s\n' "$1" >&2
}

# block, loud, once the window is spent: a check begun past it could outrun the harness kill
# .note = named arg `scratch=`, removed before the exit
fail_if_chain_window_spent() {
  local scratch=""
  local "$@"
  get_chain_window_left
  [[ -z "$CHAIN_WINDOW_LEFT" || "$CHAIN_WINDOW_LEFT" -gt 0 ]] && return 0
  rm -rf "$scratch"
  emit_chain_fault "💥 MalfunctionError: $ABSORBED_CHAIN_LABEL ran out of its ${ABSORBED_CHAIN_DEADLINE}s window before every check ran; the call stays blocked — retry once the host is less loaded"
  exit 2
}

# .what = run one absorbed check under a bound of the window left; return its code, or 124
#         when the bound stopped it
# .why  = a check that outruns the window is killed by the harness, and a killed hook reads as
#         a permit; so the bound must stay true on every host, `timeout` or not
# .note = named args `hook=`, `base=` (the scratch path stem for .out and .err), `seconds=`
#         (empty = no window, run unbound)
# .note = with no `timeout` binary (a bare macos), a pure-bash watchdog stops the check: it marks
#         the stop, then sends TERM. its fds point at /dev/null, so a sleep it leaves behind
#         never keeps the harness pipe open
run_chain_check_bound() {
  local hook="" base="" seconds=""
  local "$@"
  local rc=0 pid watchdog
  if [[ -z "$seconds" ]]; then
    bash "$hook" <<< "$ABSORBED_CHAIN_STDIN" > "$base.out" 2> "$base.err" || rc=$?
    return "$rc"
  fi
  if type -P timeout > /dev/null; then
    timeout "${seconds}s" bash "$hook" <<< "$ABSORBED_CHAIN_STDIN" > "$base.out" 2> "$base.err" || rc=$?
    return "$rc"
  fi
  bash "$hook" <<< "$ABSORBED_CHAIN_STDIN" > "$base.out" 2> "$base.err" &
  pid=$!
  { sleep "$seconds" && : > "$base.stopped" && kill -TERM "$pid"; } > /dev/null 2>&1 < /dev/null &
  watchdog=$!
  wait "$pid" || rc=$?
  # the watchdog has naught left to do; it exits non-zero once stopped, which is no fault
  kill "$watchdog" 2> /dev/null || true
  wait "$watchdog" 2> /dev/null || true
  [[ -e "$base.stopped" ]] && return 124
  return "$rc"
}

run_absorbed_chain() {
  local scratch hook i rc text json="" crash_code=0 blocked=false
  local -a codes=() errs=() outs=()
  scratch="$(mktemp -d)" || {
    emit_chain_fault "💥 MalfunctionError: $ABSORBED_CHAIN_LABEL could not make a scratch dir; the call stays blocked — retry once"
    exit 2
  }
  for hook in "${ABSORBED_CHAIN_HOOKS[@]}"; do
    if [[ ! -f "$hook" ]]; then
      rm -rf "$scratch"
      emit_chain_fault "💥 MalfunctionError: $ABSORBED_CHAIN_LABEL could not find the absorbed check $hook; the call stays blocked — reinstall the mechanic role"
      exit 2
    fi
    fail_if_chain_window_spent scratch="$scratch"
    # bound the check by the window left, so one slow check cannot eat the harness window
    rc=0
    run_chain_check_bound hook="$hook" base="$scratch/${#codes[@]}" seconds="$CHAIN_WINDOW_LEFT" || rc=$?
    # a check the bound stopped never gave its verdict: it blocks, and says why
    if [[ -n "$CHAIN_WINDOW_LEFT" && "$rc" == 124 ]]; then
      printf '%s\n' "💥 MalfunctionError: $ABSORBED_CHAIN_LABEL stopped the absorbed check ${hook##*/} at the end of its ${ABSORBED_CHAIN_DEADLINE}s window; the call stays blocked — retry once the host is less loaded" >> "$scratch/${#codes[@]}.err"
      rc=2
    fi
    codes+=("$rc")
  done
  if [[ -n "$ABSORBED_CHAIN_SELF" ]]; then
    fail_if_chain_window_spent scratch="$scratch"
    rc=0
    MECHANIC_HOOK_FAST_HEAD=off bash "$ABSORBED_CHAIN_SELF" "$@" <<< "$ABSORBED_CHAIN_STDIN" > "$scratch/${#codes[@]}.out" 2> "$scratch/${#codes[@]}.err" || rc=$?
    codes+=("$rc")
  fi
  for i in "${!codes[@]}"; do
    text=""; IFS= read -r -d '' text < "$scratch/$i.out" || true; outs+=("$text")
    text=""; IFS= read -r -d '' text < "$scratch/$i.err" || true; errs+=("$text")
  done
  rm -rf "$scratch"

  # a block wins
  for i in "${!codes[@]}"; do
    [[ "${codes[i]}" == 2 ]] && blocked=true
  done
  if [[ "$blocked" == true ]]; then
    for i in "${!codes[@]}"; do [[ "${codes[i]}" == 2 ]] && printf '%s' "${errs[i]}" >&2; done
    for i in "${!codes[@]}"; do [[ "${codes[i]}" != 0 && "${codes[i]}" != 2 ]] && printf '%s' "${errs[i]}" >&2; done
    exit 2
  fi

  # else a json decision, else a crash, else every stdout
  for i in "${!codes[@]}"; do
    [[ "${outs[i]}" == '{'* && -z "$json" ]] && json="${outs[i]}"
    [[ "${codes[i]}" != 0 && "$crash_code" == 0 ]] && crash_code="${codes[i]}"
  done
  if [[ -n "$json" ]]; then
    printf '%s' "$json"
    exit 0
  fi
  if [[ "$crash_code" != 0 ]]; then
    for i in "${!codes[@]}"; do [[ "${codes[i]}" != 0 ]] && printf '%s' "${errs[i]}" >&2; done
    exit "$crash_code"
  fi
  for i in "${!codes[@]}"; do printf '%s' "${outs[i]}"; done
  exit 0
}
