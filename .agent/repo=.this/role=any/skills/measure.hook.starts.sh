#!/usr/bin/env bash
######################################################################
# .what = count the process starts and forks one run of a hook costs
#
# .why  = a hook on a hot path pays per start; a claim "fewer processes"
#         needs a count, not a guess (rule.require.count-starts-with-strace)
#
# usage:
#   measure.hook.starts.sh --hook <path> [--stdin '<json>'] [--env KEY=VAL]...
#   measure.hook.starts.sh --hook <path> --stdin-from <payload.json>   # a payload a hook would refuse on the command line
#
# guarantee:
#   - runs the hook once under strace -f, with stdin and env as given
#   - prints execve (starts) and clone/fork (forks) counts, and the hook's exit
#   - read only: writes the trace to a temp file, removes it after
#   - exit 2 with the fix if strace or the hook is absent
######################################################################
set -euo pipefail

HOOK=""
STDIN_TEXT=""
ENV_PAIRS=()
while [[ $# -gt 0 ]]; do
  case "$1" in
    --hook) HOOK="${2:-}"; shift 2 ;;
    --stdin) STDIN_TEXT="${2:-}"; shift 2 ;;
    --stdin-from)
      [[ -f "${2:-}" ]] || { echo "✋ ConstraintError: --stdin-from names no file: ${2:-<none>}" | tee /dev/stderr; exit 2; }
      STDIN_TEXT="$(cat "$2")"; shift 2 ;;
    --env) ENV_PAIRS+=("${2:-}"); shift 2 ;;
    --skill|--repo|--role) shift 2 ;; # forwarded by rhx; not ours
    --help | -h)
      sed -n '2,16p' "$0"
      exit 0
      ;;
    *)
      echo "✋ ConstraintError: unknown argument: $1" | tee /dev/stderr
      echo "   └─ fix: measure.hook.starts.sh --hook <path> [--stdin '<json>'] [--env KEY=VAL]"
      exit 2
      ;;
  esac
done

# refuse an absent hook or an absent strace
if [[ -z "$HOOK" || ! -f "$HOOK" ]]; then
  echo "✋ ConstraintError: --hook names no file: ${HOOK:-<none>}" | tee /dev/stderr
  echo "   └─ fix: pass the path of the hook to measure"
  exit 2
fi
if ! command -v strace >/dev/null; then
  echo "✋ ConstraintError: strace is not installed" | tee /dev/stderr
  echo "   └─ fix: sudo apt-get install -y strace"
  exit 2
fi

# run the hook once under strace, then count the calls
TRACE="$(mktemp)"
trap 'rm -f "$TRACE"' EXIT
RC=0
printf '%s' "$STDIN_TEXT" | env "${ENV_PAIRS[@]+"${ENV_PAIRS[@]}"}" \
  strace -f -qq -e trace=execve,clone,clone3,fork,vfork -o "$TRACE" bash "$HOOK" >/dev/null 2>&1 || RC=$?
STARTS=$(grep -c 'execve(' "$TRACE" || true)
FORKS=$(grep -cE '(clone3?|v?fork)\(' "$TRACE" || true)

echo "🐢 measured"
echo ""
echo "🐚 measure.hook.starts"
echo "   ├─ hook: $HOOK"
echo "   ├─ starts: $STARTS (execve, the bash itself included)"
echo "   ├─ forks: $FORKS"
echo "   └─ exit: $RC"
