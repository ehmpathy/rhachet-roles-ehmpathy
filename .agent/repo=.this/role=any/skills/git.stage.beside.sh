#!/usr/bin/env bash
######################################################################
# .what = stage an edit to a tracked file whose worktree copy carries
#         box-local edits that must never be committed
#
# .why  = the actor settings files here carry box-local edits (a newer
#         rhachet layout); a role permission change still owes an edit
#         to the committed copy. git.stage.add would sweep the local
#         edits in. this sets them aside, lets the committed copy be
#         edited and staged, then puts them back
#
# usage:
#   git.stage.beside.sh begin --path <file>    # save the local copy; worktree = HEAD copy
#   (edit the file, then)
#   git.stage.beside.sh end --path <file>      # stage the edit; worktree = local copy + the edit
#   git.stage.beside.sh repair --path <file> --blob <sha>
#                                              # set a stuck (unmerged) index entry to <sha>
#
# guarantee:
#   - begin refuses (exit 2) a file with staged changes, or a second begin
#   - the local copy is saved under the git dir, named for the path
#   - end stages the file as edited (the index never changes after), then
#     writes the worktree as a 3-way merge of (local copy, HEAD, the edit):
#     where the two overlap, the local copy wins, since the box-local edits
#     are what this box runs; the committed edit still reaches the index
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

# the staged lines added and deleted of one file, as "<added>/<deleted>"
get_staged_delta_of() {
  git diff --cached --numstat -- "$1" | cut -f1,2 | tr '\t' '/'
}

VERB=""
FILE=""
BLOB=""
while [[ $# -gt 0 ]]; do
  case "$1" in
    --skill|--repo|--role) shift $(( $# > 1 ? 2 : 1 )) ;;
    --path) FILE="${2:-}"; shift $(( $# > 1 ? 2 : 1 )) ;;
    --blob) BLOB="${2:-}"; shift $(( $# > 1 ? 2 : 1 )) ;;
    --help|-h) echo "usage: rhx git.stage.beside begin|end --path <file> | repair --path <file> --blob <sha>"; exit 0 ;;
    begin|end|repair) VERB="$1"; shift ;;
    *) echo "✋ ConstraintError: unknown argument: $1 (see --help)" | emit_both; exit 2 ;;
  esac
done
[[ -n "$VERB" ]] || { echo "✋ ConstraintError: verb must be begin, end, or repair" | emit_both; exit 2; }
[[ -n "$FILE" ]] || { echo "✋ ConstraintError: --path <file> is required" | emit_both; exit 2; }

REPO_ROOT=$(git rev-parse --show-toplevel 2> /dev/null) || { echo "✋ ConstraintError: not inside a git repo; run from the repo whose file you stage" | emit_both; exit 2; }
cd "$REPO_ROOT"
git ls-files --error-unmatch -- "$FILE" > /dev/null 2>&1 || { echo "✋ ConstraintError: $FILE is not tracked" | emit_both; exit 2; }
SLUG=$(printf '%s' "$FILE" | tr '/' '_')
GIT_DIR_ABS=$(git rev-parse --absolute-git-dir)
LOCAL_COPY="$GIT_DIR_ABS/stage.beside.$SLUG.local"

echo "🐢 stage beside the local edits"
echo ""
echo "🐚 git.stage.beside $VERB"
echo "   ├─ path: $FILE"

# repair: set a stuck index entry to a known blob
if [[ "$VERB" == "repair" ]]; then
  [[ "$BLOB" =~ ^[0-9a-f]{40}$ ]] || { echo "   └─ ✋ ConstraintError: --blob <sha> is required, 40 hex chars" | emit_both; exit 2; }
  git cat-file -e "$BLOB" 2> /dev/null || { echo "   └─ ✋ ConstraintError: blob $BLOB is absent" | emit_both; exit 2; }
  git update-index --force-remove -- "$FILE"
  git update-index --add --cacheinfo "100644,$BLOB,$FILE"
  echo "   └─ index entry set to ${BLOB:0:8}"
  exit 0
fi

# begin: save the local copy, expose the HEAD copy
if [[ "$VERB" == "begin" ]]; then
  [[ -f "$LOCAL_COPY" ]] && { echo "   └─ ✋ ConstraintError: a begin is already open; run end first" | emit_both; exit 2; }
  git diff --cached --quiet -- "$FILE" || { echo "   └─ ✋ ConstraintError: $FILE has staged changes; commit or unstage them first" | emit_both; exit 2; }
  cp -- "$FILE" "$LOCAL_COPY"
  git checkout HEAD -- "$FILE"
  echo "   ├─ saved: the local copy"
  echo "   └─ next: edit the committed copy, then run end"
  exit 0
fi

# end: stage the edit, then write the worktree as local copy + the edit
[[ -f "$LOCAL_COPY" ]] || { echo "   └─ ✋ ConstraintError: no begin is open for $FILE" | emit_both; exit 2; }
git add -- "$FILE"
echo "   ├─ staged: $(get_staged_delta_of "$FILE") lines (+/-)"
BASE_COPY="$GIT_DIR_ABS/stage.beside.$SLUG.base"
EDIT_COPY="$GIT_DIR_ABS/stage.beside.$SLUG.edit"
git show "HEAD:$FILE" > "$BASE_COPY"
cp -- "$FILE" "$EDIT_COPY"
# --ours settles every overlap, so a nonzero exit is a fault; the worktree is left as the edit, the local copy kept
MERGED_COPY="$GIT_DIR_ABS/stage.beside.$SLUG.merged"
MERGE_ERR=$(git merge-file --ours -p "$LOCAL_COPY" "$BASE_COPY" "$EDIT_COPY" 2>&1 > "$MERGED_COPY") || {
  MERGE_FAULT="   └─ 💥 MalfunctionError: git merge-file could not rebuild the worktree copy
      ├─ git said: $MERGE_ERR
      └─ the local copy is kept at $LOCAL_COPY; the index has the staged edit"
  printf '%s\n' "$MERGE_FAULT"
  printf '%s\n' "$MERGE_FAULT" >&2
  rm -f "$BASE_COPY" "$EDIT_COPY" "$MERGED_COPY"
  exit 1
}
cp -- "$MERGED_COPY" "$FILE"
rm -f "$LOCAL_COPY" "$BASE_COPY" "$EDIT_COPY" "$MERGED_COPY"
echo "   └─ worktree = the local copy + the edit (the local copy wins an overlap); index = the staged edit"
