#!/usr/bin/env bash
######################################################################
# .what = move many files at once, from a tsv of `from<TAB>to` pairs
#
# .why  = a reorg of a brief tree moves dozens of files; one mvsafe
#         call per file is slow and easy to half-finish. one plan shows
#         every move and checks every pair before the first one moves
#
# usage:
#   rhx mvsafe.batch --pairs moves.tsv                # plan (default)
#   rhx mvsafe.batch --pairs moves.tsv --mode apply   # apply
#
# guarantee:
#   - every path resolves inside the repo, never in .meter/ or .branch/.bind/
#   - plan checks every pair first: source present, target absent, no path named
#     twice or nested under another source, no target inside its own source,
#     under another target, or under a file; any failure → exit 2, no file moved
#   - apply creates each target's parent dir, then moves
#   - blank lines and lines that start with `#` are skipped
######################################################################

set -euo pipefail

# the shared claude.tools lib: refuse_if_human_grant, is_path_within_repo_root, emit_to_both_streams
SKILL_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$SKILL_DIR/output.sh"

PAIRS=""
MODE="plan"

while [[ $# -gt 0 ]]; do
  case $1 in
    --pairs) PAIRS="$2"; shift 2 ;;
    --mode) MODE="$2"; shift 2 ;;
    --skill|--role|--repo) shift 2 ;;
    --help|-h) sed -n '2,20p' "$0"; exit 0 ;;
    *) echo "✋ ConstraintError: unknown arg $1 (see --help)" | emit_to_both_streams; exit 2 ;;
  esac
done

# reject absent or bad input
if [[ -z "$PAIRS" || ! -f "$PAIRS" ]]; then
  echo "✋ ConstraintError: --pairs <tsv file> is required and must exist" | emit_to_both_streams
  echo "   fix: rhx mvsafe.batch --pairs moves.tsv" | emit_to_both_streams
  exit 2
fi
if [[ "$MODE" != "plan" && "$MODE" != "apply" ]]; then
  echo "✋ ConstraintError: --mode must be plan or apply, got '$MODE'" | emit_to_both_streams
  exit 2
fi
ROOT_RAW="$(git rev-parse --show-toplevel 2>/dev/null)" || { echo "✋ ConstraintError: run mvsafe.batch inside a git repo" | emit_to_both_streams; exit 2; }
ROOT="$(realpath "$ROOT_RAW")"

# whether a repo-relative path, each symlink followed, sits inside the repo: the one shared bound
is_inside_repo() { is_path_within_repo_root --path "$(realpath -m "$ROOT/$1")" --root "$ROOT"; }

# each refusal is kept, then shown under the summary, so the whole verdict reads as one tree
declare -a REFUSALS=()
refuse() { REFUSALS+=("$1"); }

# check every pair before any move
declare -a FROMS=() TOS=()
declare -A SEEN=() SEEN_FROM=()
PAIRS_READ=0
while IFS=$'\t' read -r FROM TO || [[ -n "${FROM:-}" ]]; do
  [[ -z "${FROM// }" || "$FROM" == \#* ]] && continue
  PAIRS_READ=$((PAIRS_READ + 1))
  if [[ -z "${TO:-}" ]]; then refuse "no target for: $FROM"; continue; fi
  # a `..` segment or a lead `/` is refused by text; a name like `foo..bar.md` is no segment and passes
  if [[ "/$FROM/" == */../* || "/$TO/" == */../* || "$FROM" == /* || "$TO" == /* ]]; then
    refuse "path must be repo-relative, no '..': $FROM → $TO"; continue
  fi
  # a symlink inside the repo can still lead out of it; the bound is checked on the resolved path
  if ! is_inside_repo "$FROM" || ! is_inside_repo "$TO"; then
    refuse "path resolves outside the repo: $FROM → $TO"; continue
  fi
  # refuse a move out of, or into, a grant a human owns (.meter/, .branch/.bind/), as mvsafe does
  refuse_if_human_grant --skill mvsafe.batch --path "$(realpath -m "$ROOT/$FROM")" --root "$ROOT"
  refuse_if_human_grant --skill mvsafe.batch --path "$(dirname "$(realpath -ms "$ROOT/$FROM")")" --root "$ROOT"
  refuse_if_human_grant --skill mvsafe.batch --path "$(realpath -m "$ROOT/$TO")" --root "$ROOT"
  if [[ ! -e "$ROOT/$FROM" ]]; then refuse "source absent: $FROM"; continue; fi
  if [[ -e "$ROOT/$TO" ]]; then refuse "target present: $TO"; continue; fi
  if [[ -n "${SEEN[$TO]:-}" ]]; then refuse "target named twice: $TO"; continue; fi
  # a source moved once is gone; a second pair on it would die mid-apply, after the first moves
  if [[ -n "${SEEN_FROM[$FROM]:-}" ]]; then refuse "source named twice: $FROM"; continue; fi
  SEEN[$TO]=1
  SEEN_FROM[$FROM]=1
  FROMS+=("$FROM"); TOS+=("$TO")
done < "$PAIRS"

# refuse a pair whose path sits under another pair's source: the first move takes it along, so the
# second dies mid-apply, after earlier moves landed
for i in "${!FROMS[@]}"; do
  for j in "${!FROMS[@]}"; do
    [[ "$i" == "$j" ]] && continue
    if [[ "${FROMS[$j]}" == "${FROMS[$i]}"/* || "${TOS[$j]}" == "${FROMS[$i]}"/* ]]; then
      refuse "a pair nests under the source ${FROMS[$i]}: ${FROMS[$j]} → ${TOS[$j]}"
    fi
  done
done

# refuse a target the final tree cannot contain: inside its own source, under another target, or under a
# file. each passes a per-pair check, then dies mid-apply on `mv` or `mkdir -p`, after earlier moves landed
for j in "${!TOS[@]}"; do
  if [[ "${TOS[$j]}" == "${FROMS[$j]}"/* ]]; then
    refuse "a target sits inside its own source: ${FROMS[$j]} → ${TOS[$j]}"
  fi
  ANCESTOR="$(dirname "${TOS[$j]}")"
  while [[ "$ANCESTOR" != "." && "$ANCESTOR" != "/" ]]; do
    if [[ -n "${SEEN[$ANCESTOR]:-}" ]]; then
      refuse "a target sits under another target $ANCESTOR: ${FROMS[$j]} → ${TOS[$j]}"
    fi
    if [[ -e "$ROOT/$ANCESTOR" && ! -d "$ROOT/$ANCESTOR" ]]; then
      refuse "a target sits under a file, not a dir, $ANCESTOR: ${FROMS[$j]} → ${TOS[$j]}"
    fi
    ANCESTOR="$(dirname "$ANCESTOR")"
  done
done

# refused: one tree, on both streams, each refusal a child of the summary
if (( ${#REFUSALS[@]} > 0 )); then
  {
    echo "🐢 mvsafe.batch ($MODE)"
    echo "   ├─ pairs: $PAIRS_READ"
    echo "   └─ ✋ ConstraintError: ${#REFUSALS[@]} pair(s) refused; no file moved"
    LAST=$(( ${#REFUSALS[@]} - 1 ))
    for k in "${!REFUSALS[@]}"; do
      if (( k == LAST )); then echo "      └─ ${REFUSALS[$k]}"; else echo "      ├─ ${REFUSALS[$k]}"; fi
    done
  } | emit_to_both_streams
  exit 2
fi

echo "🐢 mvsafe.batch ($MODE)"
echo "   ├─ pairs: $PAIRS_READ"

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
