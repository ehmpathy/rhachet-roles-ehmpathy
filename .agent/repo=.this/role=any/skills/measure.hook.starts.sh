#!/usr/bin/env bash
######################################################################
# .what = count the process starts and forks a hook run, or a live process, costs
#
# .why  = a hook on a hot path pays per start; a claim "fewer processes"
#         needs a count, not a guess (rule.require.count-starts-with-strace)
#
# usage:
#   measure.hook.starts.sh --hook <path> [--stdin '<json>'] [--env KEY=VAL]...
#   measure.hook.starts.sh --hook <path> --stdin-from <payload.json>   # a payload a hook would refuse on the command line
#   measure.hook.starts.sh --pid <pid> --seconds <n>                   # a live process (a daemon), over a window
#
# guarantee:
#   - a hook runs once under strace -f, with stdin and env as given
#   - a pid is traced for --seconds, children included, then let go
#   - prints execve (starts) and clone/fork (forks) counts, and the programs started
#   - read only: writes the trace to a temp file, removes it after
#   - exit 2 with the fix if strace, the hook, or the pid is absent
######################################################################
set -euo pipefail

HOOK=""
PID=""
SECONDS_FOR=""
STDIN_TEXT=""
ENV_PAIRS=()
while [[ $# -gt 0 ]]; do
  case "$1" in
    --hook) HOOK="${2:-}"; shift 2 ;;
    --pid) PID="${2:-}"; shift 2 ;;
    --seconds) SECONDS_FOR="${2:-}"; shift 2 ;;
    --stdin) STDIN_TEXT="${2:-}"; shift 2 ;;
    --stdin-from)
      [[ -f "${2:-}" ]] || { echo "✋ ConstraintError: --stdin-from names no file: ${2:-<none>}" | tee /dev/stderr; exit 2; }
      STDIN_TEXT="$(cat "$2")"; shift 2 ;;
    --env) ENV_PAIRS+=("${2:-}"); shift 2 ;;
    --skill|--repo|--role) shift 2 ;; # forwarded by rhx; not ours
    --help | -h)
      sed -n '2,19p' "$0"
      exit 0
      ;;
    *)
      echo "✋ ConstraintError: unknown argument: $1" | tee /dev/stderr
      echo "   └─ fix: measure.hook.starts.sh --hook <path> | --pid <pid> --seconds <n>"
      exit 2
      ;;
  esac
done

# refuse an absent target or an absent strace
if ! command -v strace >/dev/null; then
  echo "✋ ConstraintError: strace is not installed" | tee /dev/stderr
  echo "   └─ fix: sudo apt-get install -y strace"
  exit 2
fi
if [[ -n "$PID" ]]; then
  if ! kill -0 "$PID" 2>/dev/null || [[ ! "$SECONDS_FOR" =~ ^[0-9]+$ ]]; then
    echo "✋ ConstraintError: --pid names no live process, or --seconds is no whole number" | tee /dev/stderr
    echo "   └─ fix: --pid <live pid> --seconds <n>"
    exit 2
  fi
fi
if [[ -z "$PID" ]] && [[ -z "$HOOK" || ! -f "$HOOK" ]]; then
  echo "✋ ConstraintError: --hook names no file: ${HOOK:-<none>}" | tee /dev/stderr
  echo "   └─ fix: pass the path of the hook to measure, or --pid <pid> --seconds <n>"
  exit 2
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
  ERRS="$(timeout --signal=INT "$SECONDS_FOR" strace -f -qq -e trace=execve,clone,clone3,fork,vfork -o "$TRACE" -p "$PID" 2>&1 >/dev/null)" || true
  if [[ "$ERRS" == *"attach"* || "$ERRS" == *"not permitted"* ]]; then
    echo "💥 MalfunctionError: strace could not attach to pid $PID: ${ERRS%%$'\n'*}" | tee /dev/stderr
    echo "   └─ fix: ptrace_scope $(cat /proc/sys/kernel/yama/ptrace_scope 2>/dev/null || echo '?') admits only a descendant; run the process under --hook, or trace as its parent"
    exit 1
  fi
fi

# a hook: run it once under the trace
if [[ -z "$PID" ]]; then
  printf '%s' "$STDIN_TEXT" | env "${ENV_PAIRS[@]+"${ENV_PAIRS[@]}"}" \
    strace -f -qq -e trace=execve,clone,clone3,fork,vfork -o "$TRACE" bash "$HOOK" >/dev/null 2>&1 || RC=$?
fi
STARTS=$(grep -c 'execve(' "$TRACE" || true)
FORKS=$(grep -cE '(clone3?|v?fork)\(' "$TRACE" || true)
PROGRAMS=$(grep -oE 'execve\("[^"]+"' "$TRACE" | sed -E 's|.*/||; s|"$||' | sort | uniq -c | sort -rn | awk '{ printf "%s×%s ", $2, $1 }' || true)

echo "🐢 measured"
echo ""
echo "🐚 measure.hook.starts"
echo "   ├─ target: $TARGET"
echo "   ├─ starts: $STARTS (execve)"
echo "   ├─ forks: $FORKS"
echo "   ├─ programs: ${PROGRAMS:-none}"
echo "   └─ exit: $RC"
