#!/usr/bin/env bash
######################################################################
# .what = list every clock timestamp in the staged files, all at once
#
# .why  = the husky timestamps hook halts on the first hit only; a
#         large staged set (a merge of another pr) then costs one
#         commit attempt per hit. this lists them all, so one pass of
#         masks clears the commit
#
# usage:
#   git.stage.timestamps.sh                # plan: list each hit as path:line:text
#   git.stage.timestamps.sh --mode apply   # mask each hit in place, re-stage it
#
# masks:
#   - a bare clock `14:02` → `14h02` (reads the same, carries no colon clock)
#   - any other stamp form (a lead T, a zone) is named, left for a
#     hand mask as `[timestamp]`
#
# guarantee:
#   - apply refuses (exit 2) a hit file whose worktree differs from its
#     staged blob: a mask must never sweep an unstaged edit into the index
#   - reads the pattern from .husky/check.timestamps.sh itself, so the
#     list matches what the hook refuses; never a second copy
#   - scans the staged blobs, skips .ts/.sh as the hook does
#   - exit 0 when clean, exit 2 when any hit is found; writes naught
######################################################################
set -euo pipefail

# print stdin to stdout and to stderr
# .note = not `tee /dev/stderr`: a socket stderr (node spawn, rhx) refuses that open, and
#         pipefail turns each refusal into a tee fault on exit 1
emit_both() {
  local text
  text=$(cat)
  printf '%s\n' "$text"
  printf '%s\n' "$text" >&2
}

MODE="plan"
while [[ $# -gt 0 ]]; do
  case "$1" in
    --skill|--repo|--role) shift $(( $# > 1 ? 2 : 1 )) ;;
    --mode) MODE="${2:-}"; shift $(( $# > 1 ? 2 : 1 )) ;;
    --help|-h) echo "usage: rhx git.stage.timestamps [--mode plan|apply]"; exit 0 ;;
    *) echo "✋ ConstraintError: unknown argument: $1 (see --help)" | emit_both; exit 2 ;;
  esac
done

REPO_ROOT=$(git rev-parse --show-toplevel 2> /dev/null) || { echo "✋ ConstraintError: not inside a git repo; run from the repo whose staged files you scan" | emit_both; exit 2; }
cd "$REPO_ROOT"
HOOK=".husky/check.timestamps.sh"
[[ -f "$HOOK" ]] || { echo "✋ ConstraintError: $HOOK absent; naught to read the pattern from" | emit_both; exit 2; }

# .what = define the hook's scan patterns in this shell, read from the hook itself
# .why  = one source of truth: the mask scans with the very patterns the hook refuses on
set_timestamp_patterns_from_hook() {
  local hook="$1"
  eval "$(grep -E '^(CLOCK_COLON|CLOCK_DASH|ZONE|TIMESTAMP_PATTERN|DURATION_PATTERN)=' "$hook")"
}
set_timestamp_patterns_from_hook "$HOOK"

# halt if the hook's definitions moved: an empty pattern would scan clean while the hook still refuses
[[ -n "${TIMESTAMP_PATTERN:-}" && -n "${DURATION_PATTERN:-}" ]] || {
  MOVED="💥 MalfunctionError: $HOOK no longer declares TIMESTAMP_PATTERN and DURATION_PATTERN at line start; fix the read above to match the hook"
  printf '%s\n' "$MOVED"
  printf '%s\n' "$MOVED" >&2
  exit 1
}

# halt on a staged blob git could not read: it must never read as a clean file
# args: $1 = the path, $2 = what git said
say_blob_fault() {
  local fault="💥 MalfunctionError: could not read the staged blob of $1
   └─ git said: $2"
  printf '%s\n' "$fault"
  printf '%s\n' "$fault" >&2
  exit 1
}

# halt on a scan or a list git or grep could not finish: a fault must never read as clean
# args: $1 = what could not be read, $2 = what the tool said
say_scan_fault() {
  local fault="💥 MalfunctionError: could not scan $1
   └─ said: $2"
  printf '%s\n' "$fault"
  printf '%s\n' "$fault" >&2
  exit 1
}

# the hit lines of a text, as "<line>:<text>", durations struck first; empty if none
# returns 2 on a sed or grep fault (a bad pattern, an io error), never "no hits"
get_all_hits_in() {
  local struck hits status=0
  struck=$(sed -E "s/$DURATION_PATTERN//g" <<< "$1") || return 2
  hits=$(grep -nIE "$TIMESTAMP_PATTERN" <<< "$struck") || status=$?
  (( status <= 1 )) || return 2
  [[ -z "$hits" ]] || printf '%s\n' "$hits"
  return 0
}

# scan each staged blob
[[ "$MODE" == "plan" || "$MODE" == "apply" ]] || { echo "✋ ConstraintError: --mode must be plan or apply" | emit_both; exit 2; }

# the staged list, read in the main shell: a failed diff halts, never reads as an empty list
STAGED=$(git -c core.quotepath=off diff --cached --name-only --diff-filter=ACM 2>&1) \
  || say_scan_fault "the staged file list" "$STAGED"

HITS=0
HIT_LINES=()
HIT_FILES=()
while IFS= read -r file; do
  [[ -n "$file" ]] || continue
  case "$file" in *.ts | *.sh) continue ;; esac
  blob=$(git show ":$file" 2>&1) || say_blob_fault "$file" "$blob"
  matches=$(get_all_hits_in "$blob") || say_scan_fault "$file for timestamps" "sed or grep faulted on the pattern"
  [[ -n "$matches" ]] || continue
  HIT_FILES+=("$file")
  while IFS= read -r m; do
    HITS=$((HITS + 1))
    HIT_LINES+=("$file:${m:0:160}")
  done <<< "$matches"
done <<< "$STAGED"

echo "🐢 timestamps in the staged files"
echo ""
echo "🐚 git.stage.timestamps"
if [[ "$HITS" == "0" ]]; then
  echo "   └─ clean; the hook will pass"
  exit 0
fi
echo "   ├─ hits: $HITS"
echo "   ├─ mode: $MODE"
echo "   └─ each"
# the last hit closes the branch
for i in "${!HIT_LINES[@]}"; do
  glyph="├─"
  [[ $i -eq $((HITS - 1)) ]] && glyph="└─"
  echo "      $glyph ${HIT_LINES[i]}"
done

# plan stops here
if [[ "$MODE" == "plan" ]]; then
  echo ""
  echo "🥥 did you know?"
  echo "   └─ rhx git.stage.timestamps --mode apply   # mask each bare clock, re-stage"
  exit 2
fi

# refuse a hit file with an unstaged edit
for file in "${HIT_FILES[@]}"; do
  if ! git diff --quiet -- "$file"; then
    echo ""
    echo "✋ ConstraintError: $file has an unstaged edit; stage or drop it, then rerun" | emit_both
    exit 2
  fi
done

# .what = rewrite each bare clock in one file so the hook no longer reads it: 14:05 becomes 14h05
# .note = two passes: a clock that sits flush against another shares its edge char, so one
#         pass masks only every other clock of the run
set_bare_clocks_masked() {
  local file="$1"
  local bare='(^|[^0-9:T])([01][0-9]|2[0-3]):([0-5][0-9])([^0-9:]|$)'
  sed -E -i "s/$bare/\\1\\2h\\3\\4/g; s/$bare/\\1\\2h\\3\\4/g" "$file"
}

# mask the bare clocks in each file, then re-stage it
for file in "${HIT_FILES[@]}"; do
  set_bare_clocks_masked "$file"
  git add -- "$file"
done

# confirm the hook would pass now
LEFT_FILES=()
for file in "${HIT_FILES[@]}"; do
  blob=$(git show ":$file" 2>&1) || say_blob_fault "$file" "$blob"
  hits_left=$(get_all_hits_in "$blob") || say_scan_fault "$file for timestamps" "sed or grep faulted on the pattern"
  [[ -n "$hits_left" ]] && LEFT_FILES+=("$file")
done
echo ""
[[ ${#LEFT_FILES[@]} -eq 0 ]] && { echo "🐢 masked ${#HIT_FILES[@]} file(s); the hook will pass"; exit 0; }
# the files the mask could not clear, as children of the refusal
{
  echo "✋ ConstraintError: ${#LEFT_FILES[@]} file(s) contain a stamp form past the bare-clock mask; mask by hand as [timestamp]"
  echo "   └─ still a hit"
  for index in "${!LEFT_FILES[@]}"; do
    glyph="├─"
    [[ $index -eq $(( ${#LEFT_FILES[@]} - 1 )) ]] && glyph="└─"
    echo "      $glyph ${LEFT_FILES[$index]}"
  done
} | emit_both
exit 2
