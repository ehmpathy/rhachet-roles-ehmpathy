#!/usr/bin/env bash
######################################################################
# .what = count the process starts and forks a hook run, or a live process, costs
#
# .why  = a hook on a hot path pays per start; a claim "fewer processes"
#         needs a count, not a guess (rule.require.count-starts-with-strace)
#
# usage:
#   rhx measure.hook.starts --hook <path> [--stdin '<json>'] [--env KEY=VAL]...
#   rhx measure.hook.starts --hook <path> --stdin-from <payload.json>   # a payload a hook would refuse on the command line
#   rhx measure.hook.starts --pid <pid> --seconds <n>                   # a live process (a daemon), over a window
#
# guarantee:
#   - a hook runs once under strace -f, with stdin and env as given
#   - a pid is traced for --seconds, children included, then let go
#   - prints execve (starts) and clone/fork (forks) counts, and the programs started
#   - read only: writes the trace to a temp file, removes it after
#   - exit 2 with the fix if strace, the hook, or the pid is absent
######################################################################
set -euo pipefail

# print a refusal to stdout and stderr both, then exit with its code
# args: code=<1|2> head=<error header> fix=<the fix line>
refuse() {
  local code="" head="" fix="" arg
  for arg in "$@"; do
    case "$arg" in
      code=*) code="${arg#code=}" ;;
      head=*) head="${arg#head=}" ;;
      fix=*) fix="${arg#fix=}" ;;
    esac
  done
  printf '%s\n   └─ fix: %s\n' "$head" "$fix"
  printf '%s\n   └─ fix: %s\n' "$head" "$fix" >&2
  exit "$code"
}

# the programs a trace started, by base name: "<program>×<count> ...", most starts first, then by name
# args: $1 = the strace -f output file
get_program_counts_of_trace() {
  local counts
  counts=$(grep -oE 'execve\("[^"]+"' "$1" | sed -E 's|.*/||; s|"$||' | sort | uniq -c | LC_ALL=C sort -k1,1rn -k2,2 | awk '{ printf "%s×%s ", $2, $1 }' || true)
  printf '%s' "${counts% }"
}

HOOK=""
PID=""
SECONDS_FOR=""
STDIN_TEXT=""
ENV_PAIRS=()
while [[ $# -gt 0 ]]; do
  case "$1" in
    --hook) HOOK="${2:-}"; shift $(( $# > 1 ? 2 : 1 )) ;;
    --pid) PID="${2:-}"; shift $(( $# > 1 ? 2 : 1 )) ;;
    --seconds) SECONDS_FOR="${2:-}"; shift $(( $# > 1 ? 2 : 1 )) ;;
    --stdin) STDIN_TEXT="${2:-}"; shift $(( $# > 1 ? 2 : 1 )) ;;
    --stdin-from)
      [[ -f "${2:-}" ]] || refuse code=2 head="✋ ConstraintError: --stdin-from names no file: ${2:-<none>}" fix="pass the path of a payload file"
      STDIN_TEXT="$(cat "$2")"; shift $(( $# > 1 ? 2 : 1 )) ;;
    --env) ENV_PAIRS+=("${2:-}"); shift $(( $# > 1 ? 2 : 1 )) ;;
    --skill|--repo|--role) shift $(( $# > 1 ? 2 : 1 )) ;; # forwarded by rhx; not ours
    --help | -h)
      printf '%s\n' \
        "🐢 measure.hook.starts — count the process starts and forks a hook run, or a live process, costs" \
        "" \
        "🐚 usage" \
        "   ├─ rhx measure.hook.starts --hook <path> [--stdin '<json>'] [--env KEY=VAL]..." \
        "   ├─ rhx measure.hook.starts --hook <path> --stdin-from <payload.json>" \
        "   └─ rhx measure.hook.starts --pid <pid> --seconds <n>" \
        "" \
        "🐚 inputs" \
        "   ├─ --hook        the hook to run once under strace -f" \
        "   ├─ --stdin       the payload on its stdin (default: empty)" \
        "   ├─ --stdin-from  a file whose text is the payload (one a hook would refuse on the command line)" \
        "   ├─ --env         KEY=VAL set for the hook run; repeat as needed" \
        "   ├─ --pid         a live process (a daemon) to trace, children included" \
        "   └─ --seconds     how long to trace --pid" \
        "" \
        "🐚 output" \
        "   └─ execve (starts) and clone/fork (forks) counts, and the programs started; read only"
      exit 0
      ;;
    *)
      refuse code=2 head="✋ ConstraintError: unknown argument: $1" fix="rhx measure.hook.starts --hook <path> | --pid <pid> --seconds <n>"
      ;;
  esac
done

# refuse an absent target or an absent strace
command -v strace >/dev/null \
  || refuse code=2 head="✋ ConstraintError: strace is not installed" fix="ask your human to install strace on this host, then rerun"
if [[ -n "$PID" ]]; then
  kill -0 "$PID" 2>/dev/null && [[ "$SECONDS_FOR" =~ ^[0-9]+$ ]] \
    || refuse code=2 head="✋ ConstraintError: --pid names no live process, or --seconds is no whole number" fix="--pid <live pid> --seconds <n>"
fi
if [[ -z "$PID" ]] && [[ -z "$HOOK" || ! -f "$HOOK" ]]; then
  refuse code=2 head="✋ ConstraintError: --hook names no file: ${HOOK:-<none>}" fix="pass the path of the hook to measure, or --pid <pid> --seconds <n>"
fi

# trace the target, then count the calls
TRACE="$(mktemp)"
trap 'rm -f "$TRACE"' EXIT
RC=0
TARGET="$HOOK"
[[ -n "$PID" ]] && TARGET="pid $PID, ${SECONDS_FOR}s"

# a live pid: attach for the window
if [[ -n "$PID" ]]; then
  # an attach that fails must never read as zero starts
  # .note = timeout exits 124 when the window ends, the normal close; under -qq strace says naught
  #         on success, so any text or any other exit is a fault
  STRACE_RC=0
  ERRS="$(timeout --signal=INT "$SECONDS_FOR" strace -f -qq -e trace=execve,clone,clone3,fork,vfork -o "$TRACE" -p "$PID" 2>&1 >/dev/null)" || STRACE_RC=$?
  if [[ "$ERRS" == *"attach"* || "$ERRS" == *"not permitted"* ]]; then
    refuse code=1 head="💥 MalfunctionError: strace could not attach to pid $PID: ${ERRS%%$'\n'*}" \
      fix="ptrace_scope $(cat /proc/sys/kernel/yama/ptrace_scope 2>/dev/null || echo '?') admits only a descendant; run the process under --hook, or trace as its parent"
  fi
  if [[ -n "$ERRS" || ( "$STRACE_RC" -ne 0 && "$STRACE_RC" -ne 124 ) ]]; then
    refuse code=1 head="💥 MalfunctionError: strace failed on pid $PID (exit $STRACE_RC): ${ERRS%%$'\n'*}" \
      fix="ask your human to run strace -f -p $PID in their own shell to see the fault"
  fi
fi

# a hook: run it once under the trace
if [[ -z "$PID" ]]; then
  printf '%s' "$STDIN_TEXT" | env "${ENV_PAIRS[@]+"${ENV_PAIRS[@]}"}" \
    strace -f -qq -e trace=execve,clone,clone3,fork,vfork -o "$TRACE" bash "$HOOK" >/dev/null 2>&1 || RC=$?
fi
STARTS=$(grep -c 'execve(' "$TRACE" || true)

# a hook trace always records bash's own start; zero means strace never traced it
if [[ -z "$PID" && "$STARTS" == "0" ]]; then
  refuse code=1 head="💥 MalfunctionError: strace recorded no start for $HOOK; the trace is broken, never a zero" \
    fix="ask your human to run strace -f bash $HOOK in their own shell to see the fault"
fi
FORKS=$(grep -cE '(clone3?|v?fork)\(' "$TRACE" || true)
PROGRAMS=$(get_program_counts_of_trace "$TRACE")

echo "🐢 measured"
echo ""
echo "🐚 measure.hook.starts"
echo "   ├─ target: $TARGET"
echo "   ├─ starts: $STARTS (execve)"
echo "   ├─ forks: $FORKS"
echo "   ├─ programs: ${PROGRAMS:-none}"
echo "   └─ exit: $RC"
