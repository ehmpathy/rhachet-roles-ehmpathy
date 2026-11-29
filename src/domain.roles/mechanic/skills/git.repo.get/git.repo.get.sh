#!/usr/bin/env bash
######################################################################
# git.repo.get — search and browse repos without permission prompts
#
# .what
#   access any repo you can reach (local clones or github)
#   local-first, cloud fallback, no permission prompts
#
# .when
#   - "how did another repo implement this pattern?"
#   - "what repos/files exist in this org?"
#   - "show me that file from another repo"
#
# .how
#   repos  — list repos
#     rhx git.repo.get repos --repos 'ehmpathy/*'
#     rhx git.repo.get repos --repos 'sql-*'
#
#   files  — list files in repo
#     rhx git.repo.get files --in ehmpathy/domain-objects
#     rhx git.repo.get files --in ehmpathy/domain-objects --paths '**/*.test.ts'
#
#   lines  — search or read file contents
#     search repo:  rhx git.repo.get lines --in ehmpathy/domain-objects --words 'DomainEntity'
#     search org:   rhx git.repo.get lines --repos 'ehmpathy/*' --words 'DomainEntity'
#     read file:    rhx git.repo.get lines --in ehmpathy/domain-objects --paths 'src/index.ts'
#
#   --words triggers search mode (21 lines radius by default)
#   no --words triggers read mode (full file)
#   --ref specifies branch/tag/sha (default: origin/main)
#
#   --tree peeks at a local worktree's INFLIGHT state (uncommitted edits
#          included) instead of the committed origin/main:
#     rhx git.repo.get lines --in ehmpathy/domain-objects --tree feat/x --paths 'src/index.ts'
#     rhx git.repo.get files --in ehmpathy/domain-objects --tree feat/x
#
#   .note = --tree composes with the normal repo selector (--in). output
#           labels it `tree: <name> (inflight)` so inflight state is never
#           mistaken for latest. worktrees are local-only.
#
######################################################################
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$SCRIPT_DIR/../git.commit/output.sh"
source "$SCRIPT_DIR/git.repo.get.operations.sh"

######################################################################
# arg parse
######################################################################
SUBCOMMAND=""
REPOS_GLOB=""
REPO_SLUG=""
PATHS_GLOB=""
WORDS_PATTERN=""
RADIUS="21"
REF=""
TREE_NAME=""
REFRESH="on"
LIMIT=""
LIMIT_GIVEN="false"
IGNORED="exclude"

while [[ $# -gt 0 ]]; do
  case $1 in
    # rhachet passes these - ignore them
    --skill|--repo|--role)
      shift 2
      ;;
    # subcommands
    repos|files|lines)
      SUBCOMMAND="$1"
      shift
      ;;
    # flags
    --repos)
      REPOS_GLOB="$2"
      shift 2
      ;;
    --in)
      REPO_SLUG="$2"
      shift 2
      ;;
    --paths)
      PATHS_GLOB="$2"
      shift 2
      ;;
    --words)
      WORDS_PATTERN="$2"
      shift 2
      ;;
    --radius)
      RADIUS="$2"
      shift 2
      ;;
    --ref)
      REF="$2"
      shift 2
      ;;
    --tree)
      TREE_NAME="$2"
      shift 2
      ;;
    --refresh)
      REFRESH="$2"
      shift 2
      ;;
    # a value left off falls to the validation below, which names the valid ones
    --limit)
      LIMIT="${2:-}"
      LIMIT_GIVEN="true"
      shift $(( $# > 1 ? 2 : 1 ))
      ;;
    --ignored)
      IGNORED="${2:-}"
      shift $(( $# > 1 ? 2 : 1 ))
      ;;
    --help|-h)
      echo "usage: rhx git.repo.get <subcommand> [options]"
      echo ""
      echo "subcommands:"
      echo "  repos   list repos that match a glob"
      echo "  files   list files in a repo"
      echo "  lines   search or read file contents"
      echo ""
      echo "options:"
      echo "  --repos <glob>     glob pattern for repos (e.g., 'ehmpathy/*')"
      echo "  --in <slug>        single repo (e.g., 'ehmpathy/domain-objects')"
      echo "  --paths <glob>     filter files by path glob"
      echo "  --words <pattern>  search for pattern (triggers search mode)"
      echo "  --radius <N>       context lines around matches (default: 21)"
      echo "  --ref <ref>        git ref to use (default: origin/main)"
      echo "  --tree <name>      read a local tree's inflight state instead of"
      echo "                     origin/main (uncommitted edits included)."
      echo "                     names a branch or a tree dir; the repo's own"
      echo "                     main clone counts as a tree too, so its branch"
      echo "                     reads that clone's live disk state."
      echo "                     applies to the files and lines subcommands."
      echo "  --limit <N|all>    entries to render per list (default: 20; 10 per repo"
      echo "                     in a multi-repo file list)"
      echo "  --ignored <exclude|include>"
      echo "                     with --tree: also list, search, and read files the"
      echo "                     tree gitignores (node_modules always skipped)."
      echo "                     default: exclude"
      echo "  --refresh <on|off> fetch latest before query (default: on)"
      echo ""
      echo "examples:"
      echo "  # latest committed state (the default)"
      echo "  rhx git.repo.get lines --in ehmpathy/domain-objects --paths 'src/index.ts'"
      echo ""
      echo "  # peek at inflight work in a linked worktree"
      echo "  rhx git.repo.get lines --in ehmpathy/domain-objects --tree feat/new-refs --paths 'src/index.ts'"
      echo ""
      echo "  # peek at the main clone's own live state (dirty edits included)"
      echo "  rhx git.repo.get lines --in ehmpathy/domain-objects --tree main --paths 'src/index.ts'"
      echo ""
      echo "  # every file of a tree, its gitignored scratch included"
      echo "  rhx git.repo.get files --in ehmpathy/domain-objects --tree feat/new-refs --ignored include --limit all"
      exit 0
      ;;
    *)
      # a bare token in the subcommand slot names a subcommand; all else is an argument
      if [[ -z "$SUBCOMMAND" && "$1" != -* ]]; then
        emit_usage_refusal --skill git.repo.get --message "unknown subcommand: $1 (valid subcommands: repos, files, lines)"
        exit 2
      fi
      emit_usage_refusal --skill git.repo.get --message "unknown argument: $1"
      exit 2
      ;;
  esac
done

######################################################################
# export for operations.sh
######################################################################
export REFRESH

######################################################################
# --limit — how many entries each list renders
# .why = a fixed 20 hid the answer behind "... N more" with no way to
#        reach it. `all` renders every entry
######################################################################
# refuse a --limit whose value is neither `all` nor a positive whole number, an empty one included
# .note = at most 18 significant digits: 19+ wrap negative in bash arithmetic. zeros ahead of
#         the first digit are accepted and dropped, as globsafe --head does, so `08` reads as 8
if [[ "$LIMIT_GIVEN" == "true" && "$LIMIT" != "all" && ! "$LIMIT" =~ ^0*[1-9][0-9]{0,17}$ ]]; then
  LIMIT_GOT="got: $LIMIT"; [[ -z "$LIMIT" ]] && LIMIT_GOT="the value was left off"
  emit_usage_refusal --skill git.repo.get --message "--limit must be a positive whole number of at most 18 digits, or 'all' ($LIMIT_GOT)"
  exit 2
fi
[[ "$LIMIT_GIVEN" == "true" && "$LIMIT" != "all" ]] && LIMIT="$((10#$LIMIT))"
# `all` is a cap no list reaches: the largest count head and bash compare as a whole number
LIMIT_ALL_N=2147483647
LIMIT_N=20
LIMIT_PER_REPO_N=10
[[ "$LIMIT" == "all" ]] && LIMIT="$LIMIT_ALL_N"
[[ -n "$LIMIT" ]] && LIMIT_N="$LIMIT" && LIMIT_PER_REPO_N="$LIMIT"
export LIMIT_N LIMIT_PER_REPO_N

######################################################################
# --ignored — reads gitignored files of a local worktree
# .why = a git ref carries no gitignored file, so the flag has sense only
#        with --tree; to accept and drop it would surprise the caller
######################################################################
if [[ "$IGNORED" != "exclude" && "$IGNORED" != "include" ]]; then
  IGNORED_GOT="got: $IGNORED"; [[ -z "$IGNORED" ]] && IGNORED_GOT="the value was left off"
  emit_usage_refusal --skill git.repo.get --message "--ignored must be 'exclude' or 'include' ($IGNORED_GOT)"
  exit 2
fi
if [[ "$IGNORED" == "include" && -z "$TREE_NAME" ]]; then
  emit_usage_refusal --skill git.repo.get --message "--ignored include needs --tree <name>; a git ref carries no gitignored files"
  exit 2
fi
export IGNORED

######################################################################
# --tree has no sense on the `repos` subcommand
#
# .why = `repos` enumerates repos; a worktree is a tree OF one repo, so
#        there is no answer `--tree` could change. to accept and drop it
#        would hand back a repo list the caller believes was scoped to a
#        tree (rule.forbid.surprises).
######################################################################
if [[ -n "$TREE_NAME" && "$SUBCOMMAND" == "repos" ]]; then
  fail_tree_conflict "" "--tree has no sense on the repos subcommand" \
    "a worktree is a tree of one repo, so ask for its files or lines instead" \
    "rhx git.repo.get files --in <org>/<repo> --tree $TREE_NAME" \
    "rhx git.repo.get lines --in <org>/<repo> --tree $TREE_NAME --paths '<file>'"
fi

######################################################################
# --tree is a single-repo modifier
#
# .why = a worktree belongs to one specific repo, so it cannot be
#        applied across a --repos glob. fail loud rather than guess.
######################################################################
if [[ -n "$TREE_NAME" && -n "$REPOS_GLOB" ]]; then
  fail_tree_conflict "repos: $REPOS_GLOB" "--tree cannot be combined with --repos" \
    "a worktree belongs to one repo, so select that repo with --in" \
    "rhx git.repo.get ${SUBCOMMAND:-lines} --in <org>/<repo> --tree $TREE_NAME --paths '<file>'"
fi

######################################################################
# --tree and --ref are two different source selectors
#
# .why = --ref picks a committed state; --tree picks live inflight state.
#        to honor one and drop the other would hand back a source the
#        caller did not ask for, with a label they might not re-read.
#        fail loud rather than pick a winner (rule.forbid.surprises).
######################################################################
if [[ -n "$TREE_NAME" && -n "$REF" ]]; then
  fail_tree_conflict "ref: $REF" "--tree cannot be combined with --ref" \
    "they name two different sources, so pick one" \
    "rhx git.repo.get ${SUBCOMMAND:-lines} --in <org>/<repo> --ref $REF     # committed" \
    "rhx git.repo.get ${SUBCOMMAND:-lines} --in <org>/<repo> --tree $TREE_NAME  # inflight"
fi

######################################################################
# --tree needs --in to name the repo the tree belongs to
#
# .why = a worktree belongs to one repo, so --tree cannot stand alone.
#        the three checks above catch the conflicts a caller SPELLS; this
#        catches the one they never see. with --in absent and --words
#        present, cmd_lines/cmd_files each fill REPOS_GLOB="*/*" and route
#        into their multi-repo path — and no multi path reads TREE_NAME.
#        the inflight request would be dropped with no error and no label,
#        and an ordinary origin/main search rendered as though it were what
#        was asked for (rule.forbid.failhide, rule.forbid.surprises).
#
# .note = placed last of the four on purpose. --repos and the repos
#         subcommand each name a repo scope, so their own checks above give
#         the more precise message before this broader one is reached.
######################################################################
if [[ -n "$TREE_NAME" && -z "$REPO_SLUG" ]]; then
  fail_tree_conflict "" "--tree requires --in to name its repo" \
    "a worktree belongs to one repo, so name the repo the tree belongs to" \
    "rhx git.repo.get ${SUBCOMMAND:-lines} --in <org>/<repo> --tree $TREE_NAME"
fi

######################################################################
# subcommand dispatch
######################################################################
case "$SUBCOMMAND" in
  repos)
    cmd_repos
    ;;
  files)
    cmd_files
    ;;
  lines)
    cmd_lines
    ;;
  "")
    emit_usage_refusal --skill git.repo.get --message "no subcommand specified"
    exit 2
    ;;
esac
