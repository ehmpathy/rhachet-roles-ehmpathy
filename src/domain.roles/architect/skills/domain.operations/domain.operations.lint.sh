#!/usr/bin/env bash
######################################################################
# .what = lint how a domain's operations decompose, across a set of files
#
# .why  = a word lint grades one name at a time, by its words. a public
#         step, a computation with two homes, or an asymmetric qualifier set
#         lives BETWEEN ops, so a word lint passes all three. this is its
#         structural twin: brainless, offline, deterministic, so free to run
#         every round. it sees an op only by its verb lead: get, gen, set,
#         del, is, as, or cron. a name with any other lead is not read as an op.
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
#   one op graph spans the whole set: --diffs reads every `.md` in the diff, docs
#   and demos too; scope a blueprint lint with --paths-with. `.md` → the blueprint
#   reader; other files are listed as skipped (the `.ts` reader is a follow-up)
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
# qualifier sets: `house.qualifierSets` of <role>/briefs/domain.terms/glossary.json, or of --glossary <path>.
#   no package ships that file, so the default set applies: expected/detected. an absent --glossary path → exit 2
#
# guarantee:
#   - read-only; offline; no network
#   - stdout ends in the reviewer contract (`N blockers` / `N nitpicks`), so a
#     route guard can run it as a brainless reviewer
#   - exit 0 = no defect · exit 2 = a defect, or bad input · exit 1 = malfunction
######################################################################
set -euo pipefail

# a refusal reaches both streams; two echoes, since `tee /dev/stderr` fails when a spawnSync caller hands stderr as a pipe
emit_to_both_streams() { local line; while IFS= read -r line; do echo "$line"; echo "$line" >&2; done; }

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROLE_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
GLOSSARY="$ROLE_DIR/briefs/domain.terms/glossary.json"
GLOSSARY_ASKED="false"

PATHS_WITH=()
PATHS_WOUT=()
DIFFS=""
LIMIT=40
while [[ $# -gt 0 ]]; do
  # a flag that takes a value must get one: an absent value would die on an unbound variable
  if [[ "$1" =~ ^--(paths-with|from|paths-wout|paths-without|diffs|limit|glossary)$ && $# -lt 2 ]]; then
    echo "✋ ConstraintError: $1 needs a value (see --help)" | emit_to_both_streams
    exit 2
  fi
  case "$1" in
    --paths-with|--from) PATHS_WITH+=("$2"); shift 2 ;;
    --paths-wout|--paths-without) PATHS_WOUT+=("$2"); shift 2 ;;
    --diffs) DIFFS="$2"; shift 2 ;;
    --limit) LIMIT="$2"; shift 2 ;;
    --glossary) GLOSSARY="$2"; GLOSSARY_ASKED="true"; shift 2 ;;
    --skill|--repo|--role) shift 2 ;;
    -h|--help) head -n 51 "$0" | tail -n 50; exit 0 ;;
    *) echo "✋ ConstraintError: unknown arg $1 (see --help)" | emit_to_both_streams; exit 2 ;;
  esac
done

# reject absent or bad args
[[ ${#PATHS_WITH[@]} -gt 0 || -n "$DIFFS" ]] || {
  echo "✋ ConstraintError: name a target: --paths-with <glob>, --diffs since-main, or --from <file>" | emit_to_both_streams
  exit 2
}
[[ -z "$DIFFS" || "$DIFFS" == "since-main" ]] || { echo "✋ ConstraintError: --diffs takes since-main" | emit_to_both_streams; exit 2; }
[[ "$LIMIT" =~ ^[0-9]+$ ]] || { echo "✋ ConstraintError: --limit must be a number" | emit_to_both_streams; exit 2; }
command -v node >/dev/null || { echo "✋ ConstraintError: node is required" | emit_to_both_streams; exit 2; }

# reject a --glossary path that is absent: a typo would swap in the default sets and change the verdict in silence
if [[ "$GLOSSARY_ASKED" == "true" && ! -f "$GLOSSARY" ]]; then
  {
    echo "✋ ConstraintError: --glossary names an absent file: $GLOSSARY"
    echo ""
    echo "🥥 did you know?"
    echo "   ├─ drop --glossary to use the default expected/detected set, or pass a glossary.json path"
    echo "   └─ rhx domain.operations.lint --paths-with '<glob>'"
  } | emit_to_both_streams
  exit 2
fi

# gather the target set: tracked + untracked, gitignored excluded
if ! REPO_ROOT="$(git rev-parse --show-toplevel 2>/dev/null)"; then
  echo "✋ ConstraintError: run the lint inside a git repo; the target set is read from git" | emit_to_both_streams
  exit 2
fi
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
  # a repo with no origin/main (fresh, a master default, a shallow clone) has no base to diff against
  if ! BASE="$(git merge-base origin/main HEAD 2>/dev/null)"; then
    {
      echo "✋ ConstraintError: --diffs since-main needs origin/main, and no merge base with it was found"
      echo ""
      echo "🥥 did you know?"
      echo "   ├─ name the files instead, or ask your human to fetch origin/main"
      echo "   └─ rhx domain.operations.lint --paths-with '<glob>'"
    } | emit_to_both_streams
    exit 2
  fi
  TARGETS+="$(git diff --name-only --diff-filter=d "$BASE" -- . "${EXCLUDES[@]+"${EXCLUDES[@]}"}")"$'\n'
  TARGETS+="$(git ls-files -o --exclude-standard -- . "${EXCLUDES[@]+"${EXCLUDES[@]}"}")"$'\n'
fi

# reject a set with no readable .md file here, on both streams: the node reader reports it on stderr alone
MD_READABLE=0
while IFS= read -r target; do
  [[ "$target" == *.md && -f "$target" ]] && MD_READABLE=$((MD_READABLE + 1))
done <<<"$TARGETS"
# a diff with no .md file is a clean read, not a typo: emit the reviewer contract so a route guard tallies it
if [[ "$MD_READABLE" -eq 0 && -n "$DIFFS" && ${#PATHS_WITH[@]} -eq 0 ]]; then
  echo "🌙 skipped — the diff since main has no .md file to read"
  echo "   └─ summary"
  echo "      ├─ 0 blockers"
  echo "      └─ 0 nitpicks"
  exit 0
fi
if [[ "$MD_READABLE" -eq 0 ]]; then
  {
    echo "✋ ConstraintError: no readable .md file in the target set"
    echo ""
    echo "🥥 did you know?"
    echo "   ├─ the glob reads tracked and untracked .md files; widen it"
    echo "   └─ rhx domain.operations.lint --paths-with '<dir>/**/*.md'"
  } | emit_to_both_streams
  exit 2
fi

exec node "$SCRIPT_DIR/domain.operations.lint.js" --glossary "$GLOSSARY" --limit "$LIMIT" --targets "$TARGETS"
