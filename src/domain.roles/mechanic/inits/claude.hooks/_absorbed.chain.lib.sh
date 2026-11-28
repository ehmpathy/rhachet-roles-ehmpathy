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
#   $@                    args for the self body
#
# guarantee:
#   - a block wins: every blocker's stderr, in order, then any crash's stderr; exit 2
#   - else a json decision (stdout that opens with `{`) is the whole stdout; exit 0
#   - else a crash: its stderr; its code (the merged hook's trap then keeps the call closed)
#   - else every stdout, in order; exit 0
#   - an absent absorbed hook blocks, loud
#
# .note = sourced, never run. it runs only on the doubt path, so its forks (mktemp, rm) and
#         its parse cost a clean call naught
######################################################################

run_absorbed_chain() {
  local scratch hook i rc text json="" crash_code=0 blocked=false
  local -a codes=() errs=() outs=()
  scratch="$(mktemp -d)" || {
    printf '%s\n' "💥 MalfunctionError: $ABSORBED_CHAIN_LABEL could not make a scratch dir; the call stays blocked — retry once" >&2
    exit 2
  }
  for hook in "${ABSORBED_CHAIN_HOOKS[@]}"; do
    if [[ ! -f "$hook" ]]; then
      rm -rf "$scratch"
      printf '%s\n' "💥 MalfunctionError: $ABSORBED_CHAIN_LABEL could not find the absorbed check $hook; the call stays blocked — reinstall the mechanic role" >&2
      exit 2
    fi
    rc=0
    bash "$hook" <<< "$ABSORBED_CHAIN_STDIN" > "$scratch/${#codes[@]}.out" 2> "$scratch/${#codes[@]}.err" || rc=$?
    codes+=("$rc")
  done
  if [[ -n "$ABSORBED_CHAIN_SELF" ]]; then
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
