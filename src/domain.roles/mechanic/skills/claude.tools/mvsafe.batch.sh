#!/usr/bin/env bash
######################################################################
# .what = move many files at once, from a tsv of `from<TAB>to` pairs
#
# .why  = a reorg of a brief tree moves dozens of files; one mvsafe
#         call per file is slow and easy to half-finish. one plan shows
#         every move; one apply does them all, or none
#
# usage:
#   mvsafe.batch.sh --pairs moves.tsv                # plan (default)
#   mvsafe.batch.sh --pairs moves.tsv --mode apply   # apply
#
# guarantee:
#   - every path must sit inside the repo; `..` segments are refused
#   - plan checks every pair first: source present, target absent,
#     no target named twice; any failure → exit 2, no file moved
#   - apply creates each target's parent dir, then moves
#   - blank lines and lines that start with `#` are skipped
######################################################################

set -euo pipefail

PAIRS=""
MODE="plan"

while [[ $# -gt 0 ]]; do
  case $1 in
    --pairs) PAIRS="$2"; shift 2 ;;
    --mode) MODE="$2"; shift 2 ;;
    --skill|--role|--repo) shift 2 ;;
    *) shift ;;
  esac
done

# reject absent or bad input
if [[ -z "$PAIRS" || ! -f "$PAIRS" ]]; then
  echo "✋ ConstraintError: --pairs <tsv file> is required and must exist" >&2
  echo "   fix: mvsafe.batch.sh --pairs moves.tsv" >&2
  exit 2
fi
if [[ "$MODE" != "plan" && "$MODE" != "apply" ]]; then
  echo "✋ ConstraintError: --mode must be plan or apply, got '$MODE'" >&2
  exit 2
fi
ROOT=$(git rev-parse --show-toplevel)

# check every pair before any move
declare -a FROMS=() TOS=()
declare -A SEEN=()
ERRORS=0
while IFS=$'\t' read -r FROM TO || [[ -n "${FROM:-}" ]]; do
  [[ -z "${FROM// }" || "$FROM" == \#* ]] && continue
  if [[ -z "${TO:-}" ]]; then echo "   ⛔ no target for: $FROM"; ERRORS=$((ERRORS + 1)); continue; fi
  if [[ "$FROM" == *..* || "$TO" == *..* || "$FROM" == /* || "$TO" == /* ]]; then
    echo "   ⛔ path must be repo-relative, no '..': $FROM → $TO"; ERRORS=$((ERRORS + 1)); continue
  fi
  if [[ ! -e "$ROOT/$FROM" ]]; then echo "   ⛔ source absent: $FROM"; ERRORS=$((ERRORS + 1)); continue; fi
  if [[ -e "$ROOT/$TO" ]]; then echo "   ⛔ target present: $TO"; ERRORS=$((ERRORS + 1)); continue; fi
  if [[ -n "${SEEN[$TO]:-}" ]]; then echo "   ⛔ target named twice: $TO"; ERRORS=$((ERRORS + 1)); continue; fi
  SEEN[$TO]=1
  FROMS+=("$FROM"); TOS+=("$TO")
done < "$PAIRS"

echo "🐢 mvsafe.batch ($MODE)"
echo "   ├─ pairs: ${#FROMS[@]}"
if (( ERRORS > 0 )); then
  echo "   └─ ✋ ConstraintError: $ERRORS pair(s) refused above; no file moved" >&2
  exit 2
fi

# plan: list the moves
if [[ "$MODE" == "plan" ]]; then
  for i in "${!FROMS[@]}"; do echo "   ├─ ${FROMS[$i]} → ${TOS[$i]}"; done
  echo "   └─ plan only; rerun with --mode apply"
  exit 0
fi

# apply: move each pair
for i in "${!FROMS[@]}"; do
  mkdir -p "$(dirname "$ROOT/${TOS[$i]}")"
  mv "$ROOT/${FROMS[$i]}" "$ROOT/${TOS[$i]}"
done
echo "   └─ moved ${#FROMS[@]} file(s)"
