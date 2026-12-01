#!/usr/bin/env bash
######################################################################
# .what = copy chosen line ranges of one file into another file
#
# .why  = a large doc restructure moves whole sections between files;
#         a by-hand Edit of a 150-line block costs tokens and risks drift.
#         this slices exact line ranges, in the order given.
#
# usage:
#   rhx lines.slice --from doc.md --ranges '1-90,120-140'               # print to stdout
#   rhx lines.slice --from doc.md --ranges '1-90' --into out.md         # write (upsert)
#   rhx lines.slice --from doc.md --ranges '91-99' --into out.md --idem append
#
# guarantee:
#   - --from and --into must sit inside the git repo; --into never in .meter/ or .branch/.bind/
#   - ranges are 1-based, inclusive, comma separated; 'N-$' = to end (a last line with no newline counts)
#   - a range past the end of file → exit 2, no write
#   - --into is written only after every range reads clean
######################################################################
set -euo pipefail

# the shared claude.tools lib: refuse_if_human_grant, is_path_within_repo_root, emit_to_both_streams
SKILL_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$SKILL_DIR/output.sh"

FROM=""; RANGES=""; INTO=""; IDEM="upsert"
while [[ $# -gt 0 ]]; do
  case "$1" in
    --from) FROM="$2"; shift 2 ;;
    --ranges) RANGES="$2"; shift 2 ;;
    --into) INTO="$2"; shift 2 ;;
    --idem) IDEM="$2"; shift 2 ;;
    --skill|--repo|--role) shift 2 ;;
    -h|--help) sed -n '2,19p' "$0"; exit 0 ;;
    *) echo "✋ ConstraintError: unknown arg $1 (see --help)" | emit_to_both_streams; exit 2 ;;
  esac
done

# validate inputs
[[ -n "$FROM" && -n "$RANGES" ]] || { echo "✋ ConstraintError: --from and --ranges are required" | emit_to_both_streams; exit 2; }
[[ -f "$FROM" ]] || { echo "✋ ConstraintError: no file at --from $FROM" | emit_to_both_streams; exit 2; }
[[ "$IDEM" == "upsert" || "$IDEM" == "append" ]] || { echo "✋ ConstraintError: --idem must be upsert or append" | emit_to_both_streams; exit 2; }
ROOT_RAW="$(git rev-parse --show-toplevel 2>/dev/null)" || { echo "✋ ConstraintError: run lines.slice inside a git repo" | emit_to_both_streams; exit 2; }
ROOT="$(realpath "$ROOT_RAW")"
# the repo bound, via the one shared check; paths expand from the cwd, where this skill reads and writes them
is_path_within_repo_root --path "$(realpath -m "$FROM")" --root "$ROOT" || { echo "✋ ConstraintError: --from is outside the repo" | emit_to_both_streams; exit 2; }
[[ -z "$INTO" ]] || is_path_within_repo_root --path "$(realpath -m "$INTO")" --root "$ROOT" || { echo "✋ ConstraintError: --into is outside the repo" | emit_to_both_streams; exit 2; }
[[ -z "$INTO" || ! -d "$INTO" ]] || { echo "✋ ConstraintError: --into names a directory; name a file: $INTO" | emit_to_both_streams; exit 2; }

# refuse a write into a grant a human owns (.meter/, .branch/.bind/), as every claude.tools write does
[[ -z "$INTO" ]] || refuse_if_human_grant --skill lines.slice --path "$(realpath -m "$INTO")" --root "$ROOT"

# slice each range into a buffer; awk counts an unterminated last line, where `wc -l` counts newlines only
TOTAL="$(awk 'END { print NR }' "$FROM")"
BUF="$(mktemp)"; trap 'rm -f "$BUF"' EXIT
IFS=',' read -ra PARTS <<< "$RANGES"
for part in "${PARTS[@]}"; do
  a="${part%-*}"; b="${part#*-}"
  [[ "$b" == '$' ]] && b="$TOTAL"
  [[ "$a" =~ ^[0-9]+$ && "$b" =~ ^[0-9]+$ && "$a" -ge 1 && "$a" -le "$b" ]] || { echo "✋ ConstraintError: bad range '$part'" | emit_to_both_streams; exit 2; }
  [[ "$b" -le "$TOTAL" ]] || { echo "✋ ConstraintError: range '$part' passes the end ($TOTAL lines)" | emit_to_both_streams; exit 2; }
  # awk '1' ends each line with a newline, so an unterminated last line never fuses with the next range
  sed -n "${a},${b}p" "$FROM" | awk '1' >> "$BUF"
done

# emit
if [[ -z "$INTO" ]]; then cat "$BUF"; exit 0; fi
mkdir -p "$(dirname "$INTO")"
if [[ "$IDEM" == "append" ]]; then cat "$BUF" >> "$INTO"; else cp "$BUF" "$INTO"; fi
echo "🐢 sliced $(wc -l < "$BUF") lines of $FROM ($RANGES) → $INTO ($IDEM)"
