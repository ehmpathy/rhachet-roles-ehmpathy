#!/usr/bin/env bash
######################################################################
# .what = unstage every staged path; the worktree is left untouched
#
# .why  = git.stage.add has no inverse. when a path was staged that must
#         stay out of a commit, the paved repair is to clear the index and
#         re-stage the right set
#
# usage:
#   git.stage.reset.sh                 # plan: list what would unstage
#   git.stage.reset.sh --mode apply    # unstage them all
#
# guarantee:
#   - index only (git reset --mixed); never edits, deletes, or reverts a file
#   - plan by default
#   - refuses mid-rebase or mid-merge, where a reset would drop settled conflicts
#   - exit 0 = done, exit 2 = bad input, or a rebase or merge in progress
######################################################################
set -euo pipefail

MODE="plan"
while [[ $# -gt 0 ]]; do
  case "$1" in
    # rhx passes its own dispatch args through; skip them
    --skill|--repo|--role) shift 2 ;;
    --mode) MODE="${2:-}"; shift 2 ;;
    --help|-h)
      echo "usage: git.stage.reset.sh [--mode plan|apply]"
      exit 0
      ;;
    *)
      echo "✋ ConstraintError: unknown argument: $1"
      echo "✋ ConstraintError: unknown argument: $1" >&2
      exit 2
      ;;
  esac
done

if [[ "$MODE" != "plan" && "$MODE" != "apply" ]]; then
  echo "✋ ConstraintError: --mode must be plan or apply, got: $MODE"
  echo "✋ ConstraintError: --mode must be plan or apply, got: $MODE" >&2
  exit 2
fi

# refuse mid-rebase or mid-merge: a reset there drops every settled conflict
GIT_DIR_PATH="$(git rev-parse --git-dir)"
if [[ -d "$GIT_DIR_PATH/rebase-merge" || -d "$GIT_DIR_PATH/rebase-apply" || -f "$GIT_DIR_PATH/MERGE_HEAD" ]]; then
  echo "✋ ConstraintError: a rebase or merge is in progress; a reset would drop its settled conflicts"
  echo "✋ ConstraintError: a rebase or merge is in progress; a reset would drop its settled conflicts" >&2
  exit 2
fi

STAGED_COUNT="$(git diff --cached --name-only | wc -l | tr -d ' ')"

echo "🐢 sweet"
echo ""
echo "🐚 git.stage.reset --mode $MODE"
echo "   ├─ staged: $STAGED_COUNT path(s)"

if [[ "$MODE" == "plan" ]]; then
  echo "   └─ run with --mode apply to unstage them; the worktree stays as is"
  exit 0
fi

git reset -q
echo "   └─ unstaged: $STAGED_COUNT path(s); the worktree is unchanged"
