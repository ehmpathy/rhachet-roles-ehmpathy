#!/usr/bin/env bash
######################################################################
# .what = lint how a domain's operations decompose, across a set of files
#
# .why  = glossary.check grades one name at a time, by its words. a public
#         step, a computation with two homes, or an asymmetric qualifier set
#         lives BETWEEN ops, so a word lint passes all three. this is its
#         structural twin: brainless, offline, deterministic, so free to run
#         every round. taught by blueprint 3.3.1 (gads), where all three
#         passed 19 review rounds and a human caught them.
#
# usage:
#   rhx domain.operations.lint --paths-with '.behavior/**/*.blueprint.*.yield.md'
#   rhx domain.operations.lint --paths-with 'a.md' --paths-with 'b.md' --paths-wout '**/archive/**'
#   rhx domain.operations.lint --diffs since-main
#   rhx domain.operations.lint --from path/to/blueprint.yield.md        # one file
#
# targets (the same flags as `rhx review`; each repeats):
#   --paths-with <glob>   include files that match (git pathspec glob)
#   --paths-wout <glob>   exclude files that match
#   --diffs since-main    the files changed since the fork from origin/main, plus untracked
#   --from <file>         one file (alias of one --paths-with)
#   one op graph is built across the whole set. reader by extension: `.md` →
#   the blueprint reader. other files are listed as skipped (the `.ts` reader
#   is a follow-up)
#
# flags (each a blocker):
#   facts-table     a blueprint yield with no `## facts` table   rule.require.facts-table-in-blueprints
#   orphan-twin     an …Expected op with no …Detected twin (or back)
#                                                   rule.require.symmetric-qualifier-sets
#   twin-shape      twins whose facts-table inputs differ
#   qualifier-lead  a qualifier right after the verb (getOneDetectedX)
#   pipe-through    an op whose every chain edge (A → B) goes to one op
#                                                   rule.forbid.public-steps-of-a-fact
#   double-home     one op in two facts rows, or two ops on one input + basis
#                                                   rule.require.one-home-per-computation
#   stale-row       a facts-table op named nowhere else in the set
#
# escape:
#   a line `domain.operations.lint: keep <name> — <reason>` keeps that name
#   off every flag but facts-table, with its reason on record for the reviewer
#
# qualifier sets: glossary.json `house.qualifierSets` (default expected/detected)
#
# guarantee:
#   - read-only; offline; no network
#   - stdout ends in the reviewer contract (`N blockers` / `N nitpicks`), so a
#     route guard can run it as a brainless reviewer
#   - exit 0 = no defect · exit 2 = a defect, or bad input · exit 1 = malfunction
######################################################################
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROLE_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
GLOSSARY="$ROLE_DIR/briefs/domain.terms/glossary.json"

PATHS_WITH=()
PATHS_WOUT=()
DIFFS=""
LIMIT=40
while [[ $# -gt 0 ]]; do
  case "$1" in
    --paths-with|--from) PATHS_WITH+=("$2"); shift 2 ;;
    --paths-wout|--paths-without) PATHS_WOUT+=("$2"); shift 2 ;;
    --diffs) DIFFS="$2"; shift 2 ;;
    --limit) LIMIT="$2"; shift 2 ;;
    --glossary) GLOSSARY="$2"; shift 2 ;;
    --skill|--repo|--role) shift 2 ;;
    -h|--help) head -n 50 "$0" | tail -n 49; exit 0 ;;
    *) echo "✋ ConstraintError: unknown arg $1 (see --help)" >&2; exit 2 ;;
  esac
done

# reject absent or bad args
[[ ${#PATHS_WITH[@]} -gt 0 || -n "$DIFFS" ]] || {
  echo "✋ ConstraintError: name a target: --paths-with <glob>, --diffs since-main, or --from <file>" >&2
  exit 2
}
[[ -z "$DIFFS" || "$DIFFS" == "since-main" ]] || { echo "✋ ConstraintError: --diffs takes since-main" >&2; exit 2; }
[[ "$LIMIT" =~ ^[0-9]+$ ]] || { echo "✋ ConstraintError: --limit must be a number" >&2; exit 2; }
command -v node >/dev/null || { echo "✋ ConstraintError: node is required" >&2; exit 2; }

# gather the target set: tracked + untracked, gitignored excluded
REPO_ROOT="$(git rev-parse --show-toplevel)"
cd "$REPO_ROOT"
EXCLUDES=()
for glob in "${PATHS_WOUT[@]+"${PATHS_WOUT[@]}"}"; do EXCLUDES+=(":(exclude,glob)$glob"); done
TARGETS=""
if [[ ${#PATHS_WITH[@]} -gt 0 ]]; then
  INCLUDES=()
  for glob in "${PATHS_WITH[@]}"; do INCLUDES+=(":(glob)$glob"); done
  TARGETS+="$(git ls-files -co --exclude-standard -- "${INCLUDES[@]}" "${EXCLUDES[@]+"${EXCLUDES[@]}"}")"$'\n'
fi
if [[ -n "$DIFFS" ]]; then
  BASE="$(git merge-base origin/main HEAD)"
  TARGETS+="$(git diff --name-only --diff-filter=d "$BASE" -- . "${EXCLUDES[@]+"${EXCLUDES[@]}"}")"$'\n'
  TARGETS+="$(git ls-files -o --exclude-standard -- . "${EXCLUDES[@]+"${EXCLUDES[@]}"}")"$'\n'
fi

exec node "$SCRIPT_DIR/domain.operations.lint.js" --glossary "$GLOSSARY" --limit "$LIMIT" --targets "$TARGETS"
