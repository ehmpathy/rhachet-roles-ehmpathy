#!/usr/bin/env bash
######################################################################
# .what = list every operation and object name in a file, with counts
#
# .why  = rule.always.audit-every-name-on-the-first-name-defect asks for
#         the full set of names before any rename. a by-eye read of a
#         2,000-line blueprint misses names; this lists them all.
#
# usage:
#   rhx names.list --from path/to/blueprint.md
#   rhx names.list --from path/to/blueprint.md --kind ops
#   rhx names.list --from path/to/blueprint.md --kind objects
#
# args:
#   --from   the file to scan (required)
#   --kind   ops | objects | all (default: all)
#            ops     = camelCase names that lead with a verb
#                      (get/set/gen/del/as/is/sync/...)
#            objects = PascalCase names of two or more words
#
# guarantee:
#   - read-only; prints "<count>\t<kind>\t<name>", sorted by name
#   - exit 0 = listed, 2 = bad input
######################################################################
set -euo pipefail

# the shared claude.tools lib: emit_to_both_streams, one home for a refusal on both streams
SKILL_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$SKILL_DIR/output.sh"

FROM=""
KIND="all"
while [[ $# -gt 0 ]]; do
  case "$1" in
    --from) FROM="$2"; shift 2 ;;
    --kind) KIND="$2"; shift 2 ;;
    --skill|--repo|--role) shift 2 ;;
    -h|--help) sed -n '2,24p' "$0"; exit 0 ;;
    *) echo "✋ ConstraintError: unknown arg $1 (see --help)" | emit_to_both_streams; exit 2 ;;
  esac
done

# reject absent or bad args
[[ -z "$FROM" ]] && { echo "✋ ConstraintError: --from is required" | emit_to_both_streams; exit 2; }
[[ -f "$FROM" ]] || { echo "✋ ConstraintError: file not found: $FROM" | emit_to_both_streams; exit 2; }
[[ "$KIND" =~ ^(ops|objects|all)$ ]] || { echo "✋ ConstraintError: --kind must be ops, objects, or all" | emit_to_both_streams; exit 2; }

VERBS='get|set|gen|del|as|is|sync|req|cron|exec|enqueue|dispatch|emit|compute|propagate|upsert|findsert'

# list ops: verb-led camelCase identifiers
if [[ "$KIND" == "ops" || "$KIND" == "all" ]]; then
  grep -oE "\\b($VERBS)(One|All)?[A-Z][A-Za-z0-9]*" "$FROM" | sort | uniq -c | awk '{print $1 "\top\t" $2}' || true
fi

# list objects: PascalCase identifiers of two or more words
if [[ "$KIND" == "objects" || "$KIND" == "all" ]]; then
  grep -oE '\b[A-Z][a-z0-9]+([A-Z][a-z0-9]+)+\b' "$FROM" | sort | uniq -c | awk '{print $1 "\tobject\t" $2}' || true
fi