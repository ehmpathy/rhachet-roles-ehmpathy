#!/usr/bin/env bash
######################################################################
# .what = merge an open pr's head into this branch, so this branch
#         builds on that pr's work rather than a copy of it
#
# .why  = a crew asked to "build on #N, never twin" must carry the
#         pr's commits; raw `git merge` is unpaved, and a re-merge is
#         owed each time that pr gains a commit
#
# usage:
#   git.branch.merge.pr.sh --pr <n>                  # plan (default)
#   git.branch.merge.pr.sh --pr <n> --mode apply     # merge
#   git.branch.merge.pr.sh --pr <n> --mode apply --unstaged aside
#                                # set local edits on merged paths aside,
#                                # merge, then put them back
#   git.branch.merge.pr.sh --pr <n> --restore        # re-apply an aside patch left on disk
#   git.branch.merge.pr.sh --abort                   # undo a stopped merge
#
# guarantee:
#   - never commits: the merge lands in the index; the commit goes
#     through rhx git.commit.set, so commit hooks and attribution apply
#   - refuses (exit 2) when the local origin ref lags the pr's head on
#     github: a merge of a stale head would twin the pr
#   - refuses (exit 2) on a branch named main or master
#   - merges with --no-ff --no-commit
#   - --unstaged aside: local edits on paths the merge touches are saved
#     as a patch under the git dir, reverted, the merge runs, then the
#     patch re-applies via a 3-way apply; a patch that will not re-apply
#     stays on disk, named
#   - git refuses to begin → names git's reason, exit 2, naught changed
#   - on a conflict, stops with the merge in progress, names each
#     conflicted path, exit 2; settle, stage, then commit via
#     rhx git.commit.set, or run --abort
#   - plan mode writes naught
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

# .what = render each line of a text as a branch under a label; the last one closes with └─
# .why  = a multi-line tool reply stays inside the tree, never flush-left below it
# usage: print_tree_list --stem '   ' --glyph '└─' --label 'paths' --text "$lines"
print_tree_list() {
  local stem="" glyph="└─" label="" text="" rail="   " lines=() each index branch
  while [[ $# -gt 0 ]]; do
    case "$1" in
      --stem) stem="${2:-}" ;;
      --glyph) glyph="${2:-}" ;;
      --label) label="${2:-}" ;;
      --text) text="${2:-}" ;;
      *) echo "print_tree_list: unknown argument: $1" >&2; return 1 ;;
    esac
    shift $(( $# > 1 ? 2 : 1 ))
  done
  # each line, its tabs and lead blanks trimmed; blank lines dropped
  while IFS= read -r each; do
    each="${each//$'\t'/ }"
    each="${each#"${each%%[![:space:]]*}"}"
    [[ -n "$each" ]] && lines+=("$each")
  done <<< "$text"
  [[ "$glyph" == "├─" ]] && rail="│  "
  printf '%s%s %s\n' "$stem" "$glyph" "$label"
  for index in "${!lines[@]}"; do
    branch="├─"
    [[ $index -eq $(( ${#lines[@]} - 1 )) ]] && branch="└─"
    printf '%s%s%s %s\n' "$stem" "$rail" "$branch" "${lines[$index]}"
  done
}

# .what = render a tool's reply under a label: inline when it is one line, else one branch per line
# usage: print_said --stem '   ' --glyph '└─' --label 'git said' --text "$out"
print_said() {
  local stem="" glyph="└─" label="" text="" count=0 first="" each
  while [[ $# -gt 0 ]]; do
    case "$1" in
      --stem) stem="${2:-}" ;;
      --glyph) glyph="${2:-}" ;;
      --label) label="${2:-}" ;;
      --text) text="${2:-}" ;;
      *) echo "print_said: unknown argument: $1" >&2; return 1 ;;
    esac
    shift $(( $# > 1 ? 2 : 1 ))
  done
  while IFS= read -r each; do
    [[ -z "${each//[[:space:]]/}" ]] && continue
    count=$(( count + 1 ))
    [[ $count -eq 1 ]] && first="$each"
  done <<< "$text"
  if [[ $count -le 1 ]]; then
    printf '%s%s %s: %s\n' "$stem" "$glyph" "$label" "$first"
    return 0
  fi
  print_tree_list --stem "$stem" --glyph "$glyph" --label "$label" --text "$text"
}

PR=""
MODE="plan"
ABORT="false"
UNSTAGED="refuse"
RESTORE="false"
while [[ $# -gt 0 ]]; do
  case "$1" in
    # a value flag at the end of the args shifts once, so its empty value meets the refusal below
    --skill|--repo|--role) shift $(( $# > 1 ? 2 : 1 )) ;;
    --pr) PR="${2:-}"; shift $(( $# > 1 ? 2 : 1 )) ;;
    --mode) MODE="${2:-}"; shift $(( $# > 1 ? 2 : 1 )) ;;
    --unstaged) UNSTAGED="${2:-}"; shift $(( $# > 1 ? 2 : 1 )) ;;
    --abort) ABORT="true"; shift ;;
    --restore) RESTORE="true"; shift ;;
    --help|-h)
      echo "usage: rhx git.branch.merge.pr --pr <n> [--mode plan|apply] [--unstaged aside] | --pr <n> --restore | --abort"
      exit 0
      ;;
    *)
      echo "✋ ConstraintError: unknown argument: $1 (see --help)" | emit_both
      exit 2
      ;;
  esac
done

REPO_ROOT=$(git rev-parse --show-toplevel 2> /dev/null) || { echo "✋ ConstraintError: not inside a git repo; run from the repo whose pr you merge" | emit_both; exit 2; }
cd "$REPO_ROOT"

# the paths a patch file changes, one per line (the path field of `git apply --numstat`)
get_all_paths_of_patch() {
  git apply --numstat "$1" | cut -f3
}

# the paths in both newline lists ($1, $2), one per line, sorted; blank lines dropped
get_all_paths_in_both() {
  comm -12 <(grep -v '^$' <<< "$1" | sort) <(grep -v '^$' <<< "$2" | sort)
}

# the pr's head on github, as "<ref> <oid>" (one read)
get_pr_head_of() {
  gh pr view "$1" --json headRefName,headRefOid --jq '.headRefName + " " + .headRefOid'
}

# re-apply an aside patch a prior run left on disk
if [[ "$RESTORE" == "true" ]]; then
  [[ "$PR" =~ ^[0-9]+$ ]] || { echo "✋ ConstraintError: --restore needs --pr <n>" | emit_both; exit 2; }
  LEFT_PATCH="$(git rev-parse --absolute-git-dir)/merge.pr.$PR.aside.patch"
  [[ -f "$LEFT_PATCH" ]] || { echo "🐢 no aside patch left for pr #$PR; naught to restore"; exit 0; }
  # read the paths in the main shell, so a failed numstat halts; an empty list never reaches
  # `git reset --`, which would unstage the whole index
  LEFT_PATHS=$(get_all_paths_of_patch "$LEFT_PATCH" 2>&1) || {
    LEFT_FAULT="💥 MalfunctionError: could not read the paths of $LEFT_PATCH; the patch is kept
$(print_said --stem '   ' --label 'git said' --text "$LEFT_PATHS")"
    printf '%s\n' "$LEFT_FAULT"; printf '%s\n' "$LEFT_FAULT" >&2; exit 1
  }
  mapfile -t LEFT_LIST <<< "$LEFT_PATHS"
  # the index before the apply: `apply --3way` stages the local edits, and they must stay unstaged
  LEFT_INDEX_TREE=$(git write-tree 2>&1) || {
    LEFT_FAULT="💥 MalfunctionError: could not read the index before the restore; the patch is kept at $LEFT_PATCH
$(print_said --stem '   ' --label 'git said' --text "$LEFT_INDEX_TREE")"
    printf '%s\n' "$LEFT_FAULT"; printf '%s\n' "$LEFT_FAULT" >&2; exit 1
  }
  # the local edits no longer fit the tree: a constraint the caller reconciles, the patch kept
  LEFT_APPLY=$(git apply --3way "$LEFT_PATCH" 2>&1) || {
    LEFT_FAULT="✋ ConstraintError: the local edits in the aside patch did not re-apply; the patch is kept at $LEFT_PATCH
$(print_said --stem '   ' --label 'git said' --text "$LEFT_APPLY")

🥥 did you know?
   └─ the patch above names each local edit; reapply them by hand, then delete the patch"
    printf '%s\n' "$LEFT_FAULT"; printf '%s\n' "$LEFT_FAULT" >&2; exit 2
  }
  # the reset keeps the local edits unstaged; if it fails they sit staged, so say so, patch kept
  if [[ -n "$LEFT_PATHS" ]]; then
    LEFT_RESET=$(git reset -q "$LEFT_INDEX_TREE" -- "${LEFT_LIST[@]}" 2>&1) || {
      LEFT_FAULT="💥 MalfunctionError: the local edits re-applied, but git could not unstage them; unstage them before the commit, the patch is kept at $LEFT_PATCH
$(print_said --stem '   ' --label 'git said' --text "$LEFT_RESET")"
      printf '%s\n' "$LEFT_FAULT"; printf '%s\n' "$LEFT_FAULT" >&2; exit 1
    }
  fi
  rm -f "$LEFT_PATCH"
  echo "🐢 restored ${#LEFT_LIST[@]} local edit(s) from pr #$PR's aside patch"
  exit 0
fi

# undo a stopped merge
if [[ "$ABORT" == "true" ]]; then
  ABORT_GIT_DIR=$(git rev-parse --absolute-git-dir 2>&1) || {
    echo "✋ ConstraintError: not inside a git repo; run --abort from the repo whose merge stopped" | emit_both
    exit 2
  }
  [[ -f "$ABORT_GIT_DIR/MERGE_HEAD" ]] || {
    echo "✋ ConstraintError: no merge is in progress; naught to abort" | emit_both
    exit 2
  }
  ABORT_OUT=$(git merge --abort 2>&1) || {
    ABORT_FAULT="💥 MalfunctionError: git could not abort the merge
$(print_said --stem '   ' --label 'git said' --text "$ABORT_OUT")"
    printf '%s\n' "$ABORT_FAULT"; printf '%s\n' "$ABORT_FAULT" >&2; exit 1
  }
  # a prior apply may have set local edits aside: the branch is back, but those edits are not
  shopt -s nullglob
  ABORT_ASIDE=("$ABORT_GIT_DIR"/merge.pr.*.aside.patch)
  shopt -u nullglob
  if [[ ${#ABORT_ASIDE[@]} -eq 0 ]]; then
    echo "🐢 merge aborted; the branch is back where it was"
    exit 0
  fi
  echo "🐢 merge aborted; the commits are back where they were, but local edits are still set aside"
  echo ""
  echo "🐚 git.branch.merge.pr --abort"
  ABORT_RESTORES=()
  for index in "${!ABORT_ASIDE[@]}"; do
    each="${ABORT_ASIDE[$index]}"
    each_pr="${each##*/merge.pr.}"
    each_pr="${each_pr%.aside.patch}"
    glyph="├─"
    [[ $index -eq $(( ${#ABORT_ASIDE[@]} - 1 )) ]] && glyph="└─"
    echo "   $glyph set aside: $each"
    ABORT_RESTORES+=("rhx git.branch.merge.pr --pr $each_pr --restore")
  done
  echo ""
  echo "🥥 did you know?"
  echo "   ├─ restore puts the set-aside edits back into the worktree"
  for index in "${!ABORT_RESTORES[@]}"; do
    glyph="├─"
    [[ $index -eq $(( ${#ABORT_RESTORES[@]} - 1 )) ]] && glyph="└─"
    echo "   $glyph ${ABORT_RESTORES[$index]}"
  done
  exit 0
fi

# validate input
if [[ ! "$PR" =~ ^[0-9]+$ ]]; then
  echo "✋ ConstraintError: --pr <n> is required, a pr number" | emit_both
  exit 2
fi
if [[ "$MODE" != "plan" && "$MODE" != "apply" ]]; then
  echo "✋ ConstraintError: --mode must be plan or apply, got '$MODE'" | emit_both
  exit 2
fi
if [[ "$UNSTAGED" != "refuse" && "$UNSTAGED" != "aside" ]]; then
  echo "✋ ConstraintError: --unstaged must be aside, got '$UNSTAGED'" | emit_both
  exit 2
fi

# refuse the default branch
BRANCH=$(git rev-parse --abbrev-ref HEAD)
if [[ "$BRANCH" == "main" || "$BRANCH" == "master" ]]; then
  echo "✋ ConstraintError: this branch is $BRANCH; merge a pr into a feature branch only" | emit_both
  exit 2
fi

# read the pr's head from github
PR_HEAD=$(get_pr_head_of "$PR" 2>&1) || {
  PR_FAULT="💥 MalfunctionError: could not read pr #$PR from github
$(print_said --stem '   ' --label 'gh said' --text "$PR_HEAD")"
  printf '%s\n' "$PR_FAULT"
  printf '%s\n' "$PR_FAULT" >&2
  exit 1
}
read -r HEAD_REF HEAD_OID <<< "$PR_HEAD"
LOCAL_OID=$(git rev-parse --verify --quiet "origin/$HEAD_REF" || true)

# refuse a stale local ref
if [[ "$LOCAL_OID" != "$HEAD_OID" ]]; then
  {
    echo "✋ ConstraintError: origin/$HEAD_REF lags pr #$PR's head"
    echo "   ├─ local:  ${LOCAL_OID:-absent}"
    echo "   ├─ github: $HEAD_OID"
    echo "   └─ fix: ask your human to fetch origin in their own shell, then rerun"
  } | emit_both
  exit 2
fi

AHEAD=$(git rev-list --count "HEAD..origin/$HEAD_REF")

echo "🐢 build on pr #$PR"
echo ""
echo "🐚 git.branch.merge.pr --pr $PR"
echo "   ├─ branch: $BRANCH"
echo "   ├─ merge:  origin/$HEAD_REF @ ${HEAD_OID:0:8}"
echo "   ├─ new commits: $AHEAD"
echo "   ├─ mode: $MODE"

# naught to merge
if [[ "$AHEAD" == "0" ]]; then
  echo "   └─ already carried; naught to merge"
  exit 0
fi

# plan stops here
if [[ "$MODE" == "plan" ]]; then
  echo "   └─ plan only; naught changed"
  echo ""
  echo "🥥 did you know?"
  echo "   └─ rhx git.branch.merge.pr --pr $PR --mode apply"
  exit 0
fi

# set aside local edits on paths the merge touches
ASIDE_PATCH="$(git rev-parse --absolute-git-dir)/merge.pr.$PR.aside.patch"
ASIDE_LIST=()
if [[ "$UNSTAGED" == "aside" ]]; then
  MERGE_BASE=$(git merge-base HEAD "origin/$HEAD_REF")
  # the paths both the pr and a local edit touch
  mapfile -t ASIDE_LIST < <(get_all_paths_in_both \
    "$(git diff --name-only "$MERGE_BASE" "origin/$HEAD_REF")" \
    "$(git diff --name-only HEAD)")
fi
if [[ ${#ASIDE_LIST[@]} -gt 0 ]]; then
  git diff --binary HEAD -- "${ASIDE_LIST[@]}" > "$ASIDE_PATCH"
  git checkout HEAD -- "${ASIDE_LIST[@]}"
  echo "   ├─ set aside: ${#ASIDE_LIST[@]} local edit(s)"
fi

# put the aside edits back; name a patch that will not re-apply
# args: --patch <file> -- <path>...  (no paths → naught to restore)
# returns: 2 when the patch will not re-apply; the patch stays on disk
restore_aside() {
  local patch="" fault index_tree
  # read the named flags; the paths follow the `--`
  while [[ $# -gt 0 && "$1" != "--" ]]; do
    case "$1" in
      --patch) patch="${2:-}"; shift $(( $# > 1 ? 2 : 1 )) ;;
      *) echo "restore_aside: unknown argument: $1" >&2; return 1 ;;
    esac
  done
  [[ $# -gt 0 ]] && shift
  [[ -n "$patch" ]] || { echo "restore_aside: --patch is required" >&2; return 1; }
  [[ $# -eq 0 ]] && return 0
  # the index as the merge left it: `apply --3way` stages the local edits, and a reset of
  # those paths to HEAD would drop the pr's own change to them from the merge commit
  # errexit is off in a function its caller guards with ||, so each git step is checked here
  index_tree=$(git write-tree) && [[ -n "$index_tree" ]] || {
    fault="   ├─ 💥 MalfunctionError: git could not record the merge index; the local edits stay aside, patch kept at $patch"
    printf '%s\n' "$fault"
    printf '%s\n' "$fault" >&2
    return 2
  }
  if git apply --3way "$patch" > /dev/null; then
    # the reset keeps the local edits out of the merge commit; if it fails they are staged
    git reset -q "$index_tree" -- "$@" || {
      fault="   ├─ 💥 MalfunctionError: the local edits re-applied, but git could not unstage them; unstage them before the commit, patch kept at $patch"
      printf '%s\n' "$fault"
      printf '%s\n' "$fault" >&2
      return 2
    }
    rm -f "$patch"
    echo "   ├─ restored: $# local edit(s)"
    return 0
  fi
  fault="   ├─ ✋ ConstraintError: local edits did not re-apply; patch kept at $patch"
  printf '%s\n' "$fault"
  printf '%s\n' "$fault" >&2
  return 2
}

# merge, no commit: the commit goes through rhx git.commit.set, so the
# repo's commit hooks and the seaturtle attribution apply to it
MERGE_LOG="$(git rev-parse --absolute-git-dir)/merge.pr.$PR.log"
if git merge --no-ff --no-commit "origin/$HEAD_REF" > "$MERGE_LOG" 2> "$MERGE_LOG.err"; then
  # the merge landed; a restore that failed still owes the caller exit 2
  RESTORE_CODE=0
  restore_aside --patch "$ASIDE_PATCH" -- "${ASIDE_LIST[@]}" || RESTORE_CODE=$?
  echo "   └─ merged into the index; commit owed"
  echo ""
  echo "🥥 did you know?"
  [[ "$RESTORE_CODE" == "0" ]] || echo "   ├─ after the commit, re-apply the local edits: rhx git.branch.merge.pr --pr $PR --restore"
  # a failed restore may leave the local edits staged; never promise they are left out
  if [[ "$RESTORE_CODE" == "0" ]]; then
    echo "   ├─ commit the staged merge, local edits left out"
  else
    echo "   ├─ check the index for the edits named above, then commit the staged merge"
  fi
  echo "   └─ echo \$MESSAGE | rhx git.commit.set -m @stdin --mode apply --unstaged ignore"
  exit "$RESTORE_CODE"
fi

# no merge in progress → git refused before it began
if ! git rev-parse --verify --quiet MERGE_HEAD > /dev/null; then
  # this branch exits 2 below; a restore fault has already printed its own line
  restore_aside --patch "$ASIDE_PATCH" -- "${ASIDE_LIST[@]}" || :
  {
    echo "   ├─ ✋ ConstraintError: git refused to begin the merge; naught changed"
    print_said --stem '   │  ' --label 'git said' --text "$(< "$MERGE_LOG.err")"
    echo "   └─ fix: rerun with --unstaged aside, or commit the named local edits"
  } | emit_both
  exit 2
fi

CONFLICTS=$(git diff --name-only --diff-filter=U)
{
  echo "   ├─ ✋ ConstraintError: the merge stopped on conflicts"
  # the paths close the branch, unless an aside patch line follows them
  PATHS_GLYPH="└─"
  [[ ${#ASIDE_LIST[@]} -gt 0 ]] && PATHS_GLYPH="├─"
  print_tree_list --stem '   │  ' --glyph "$PATHS_GLYPH" --label 'paths' --text "$CONFLICTS"
  [[ ${#ASIDE_LIST[@]} -gt 0 ]] && echo "   │  └─ re-apply the set-aside edits after the commit: rhx git.branch.merge.pr --pr $PR --restore"
  echo "   └─ fix: settle each path, stage it (rhx git.stage.add), then commit (rhx git.commit.set); or undo (rhx git.branch.merge.pr --abort)"
} | emit_both
exit 2
