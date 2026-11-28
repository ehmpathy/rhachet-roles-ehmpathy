#!/usr/bin/env bash
######################################################################
# .what = run many literal find-and-replace pairs through sedreplace,
#         one plan + one apply per pair, in file order
#
# .why  = a route-wide term rename is 20-40 phrase swaps. one call per
#         swap costs 2 tool calls each and invites a skipped pair; a
#         pairs file is the reviewable record of the whole rename.
#
# usage:
#   rhx sedreplace.batch --pairs .temp/rename.tsv --glob 'path/*.md'                # plan
#   rhx sedreplace.batch --pairs .temp/rename.tsv --glob 'path/*.md' --mode apply   # apply
#
# pairs file:
#   one pair per line: <old><TAB><new>. blank lines and lines that start
#   with '#' are skipped. order matters: put specific phrases first.
#
# guarantee:
#   - delegates every replace to the paved sedreplace skill (repo-bound)
#   - plan mode by default; apply runs plan then apply per pair
#   - every line is checked before the first replace; a malformed line → exit 2, no file changed
#   - prints one line per pair; fail-fast on a sub-call error
######################################################################
set -euo pipefail

# the shared claude.tools lib: emit_to_both_streams, one home for a refusal on both streams
SKILL_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$SKILL_DIR/output.sh"

PAIRS=""
GLOB=""
MODE="plan"
while [[ $# -gt 0 ]]; do
  case "$1" in
    --pairs) PAIRS="$2"; shift 2 ;;
    --glob) GLOB="$2"; shift 2 ;;
    --mode) MODE="$2"; shift 2 ;;
    --skill|--repo|--role) shift 2 ;;
    -h|--help) sed -n '2,23p' "$0"; exit 0 ;;
    *) echo "✋ ConstraintError: unknown arg $1 (see --help)" | emit_to_both_streams; exit 2 ;;
  esac
done

# reject absent or bad args
[[ -z "$PAIRS" || -z "$GLOB" ]] && { echo "✋ ConstraintError: --pairs and --glob are required" | emit_to_both_streams; exit 2; }
[[ -f "$PAIRS" ]] || { echo "✋ ConstraintError: pairs file not found: $PAIRS" | emit_to_both_streams; exit 2; }
[[ "$MODE" == "plan" || "$MODE" == "apply" ]] || { echo "✋ ConstraintError: --mode must be plan or apply" | emit_to_both_streams; exit 2; }

# check every line before the first replace: a pair that lands before a later refusal
# lands again on the rerun, and a new text that contains the old would double up
while IFS= read -r LINE || [[ -n "$LINE" ]]; do
  [[ -z "$LINE" || "$LINE" == \#* ]] && continue
  [[ "$LINE" == *$'\t'* ]] || { echo "✋ ConstraintError: no tab in line: $LINE" | emit_to_both_streams; exit 2; }
  OLD="${LINE%%$'\t'*}"
  NEW="${LINE#*$'\t'}"
  # sedreplace trims edge whitespace, so an edge space would glue words; refuse it
  [[ "$OLD" =~ ^[[:space:]]|[[:space:]]$ || "$NEW" =~ ^[[:space:]]|[[:space:]]$ ]] && { echo "✋ ConstraintError: edge whitespace in pair (sedreplace trims it): '$OLD' → '$NEW'" | emit_to_both_streams; exit 2; }
done < "$PAIRS"

# a failed sub-call closes the tree as its last branch, the sub-call's own output nested under it
emit_subcall_fault() {
  local HEAD="$1" OUT="$2"
  {
    echo "   └─ 💥 MalfunctionError: $HEAD"
    mapfile -t OUT_LINES <<<"$OUT"
    local LAST=$(( ${#OUT_LINES[@]} - 1 ))
    for k in "${!OUT_LINES[@]}"; do
      if (( k == LAST )); then echo "      └─ ${OUT_LINES[$k]}"; else echo "      ├─ ${OUT_LINES[$k]}"; fi
    done
  } | emit_to_both_streams
}

echo "🐢 sedreplace.batch ($MODE)"
echo "   ├─ glob: $GLOB"
N=0
while IFS= read -r LINE || [[ -n "$LINE" ]]; do
  # skip blanks and comments
  [[ -z "$LINE" || "$LINE" == \#* ]] && continue
  OLD="${LINE%%$'\t'*}"
  NEW="${LINE#*$'\t'}"
  N=$((N + 1))

  # plan always; apply only when asked
  if ! PLAN_OUT="$(npx rhachet run --skill sedreplace --old "$OLD" --new "$NEW" --glob "$GLOB" 2>&1)"; then
    emit_subcall_fault "sedreplace plan failed on pair $N: '$OLD' → '$NEW'" "$PLAN_OUT"
    exit 1
  fi
  # sum the per-file match counts the preview prints as '<path> (N)'
  HITS="$( { grep -oE ' \([0-9]+\)$' <<<"$PLAN_OUT" || true; } | tr -dc '0-9\n' | awk '{s+=$1} END {print s+0}')"
  if [[ "$MODE" == "apply" && "$HITS" -gt 0 ]]; then
    if ! APPLY_OUT="$(npx rhachet run --skill sedreplace --old "$OLD" --new "$NEW" --glob "$GLOB" --mode apply 2>&1)"; then
      emit_subcall_fault "sedreplace apply failed on pair $N: '$OLD' → '$NEW'" "$APPLY_OUT"
      exit 1
    fi
  fi
  echo "   ├─ [$HITS] $OLD → $NEW"
done < "$PAIRS"
echo "   └─ $N pair(s)"