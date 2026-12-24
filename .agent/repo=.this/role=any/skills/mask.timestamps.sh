#!/usr/bin/env bash
######################################################################
# .what = mask iso date-times as [time] in the files under each --path
#
# .why  = the pre-commit timestamp hook refuses a tracked file that has
#         one, and a route dir carries many (review log paths, approval
#         stamps). mask them all in one pass, before the commit
#
# usage:
#   mask.timestamps.sh --path <dir|file> [--path ...]                # plan
#   mask.timestamps.sh --path <dir|file> [--path ...] --mode apply   # write
#
# guarantee:
#   - plan by default: lists each file and its count, writes naught
#   - follows no symlink
#   - never touches the index; stage with rhx git.stage.add after
######################################################################
set -euo pipefail

MODE="plan"
PATHS=()
while [[ $# -gt 0 ]]; do
  case "$1" in
    --skill|--repo|--role) shift 2 ;;
    --path) PATHS+=("${2:-}"); shift 2 ;;
    --mode) MODE="${2:-}"; shift 2 ;;
    --help|-h)
      echo "usage: mask.timestamps.sh --path <dir|file> [--path ...] [--mode plan|apply]"
      exit 0
      ;;
    *)
      echo "✋ ConstraintError: unknown argument: $1" | tee /dev/stderr
      echo "   usage: mask.timestamps.sh --path <dir|file> [--mode plan|apply]"
      exit 2
      ;;
  esac
done

if [[ ${#PATHS[@]} -eq 0 || ( "$MODE" != "plan" && "$MODE" != "apply" ) ]]; then
  echo "✋ ConstraintError: at least one --path is required, and --mode is plan or apply" | tee /dev/stderr
  exit 2
fi

SKILL_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

echo "🐢 mask the clocks"
echo ""
echo "🐚 mask.timestamps --mode $MODE"
node "$SKILL_DIR/mask.timestamps.js" "$MODE" "${PATHS[@]}"
