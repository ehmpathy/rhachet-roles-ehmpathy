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
#   - --from and --into must sit inside the git repo
#   - ranges are 1-based, inclusive, comma separated; 'N-$' = to end
#   - a range past the end of file → exit 2, no write
#   - --into is written only after every range reads clean
######################################################################
set -euo pipefail

FROM=""; RANGES=""; INTO=""; IDEM="upsert"
while [[ $# -gt 0 ]]; do
  case "$1" in
    --from) FROM="$2"; shift 2 ;;
    --ranges) RANGES="$2"; shift 2 ;;
    --into) INTO="$2"; shift 2 ;;
    --idem) IDEM="$2"; shift 2 ;;
    --skill|--repo|--role) shift 2 ;;
    -h|--help) sed -n '2,19p' "$0"; exit 0 ;;
    *) echo "✋ ConstraintError: unknown arg $1" >&2; exit 2 ;;
  esac
done

# validate inputs
[[ -n "$FROM" && -n "$RANGES" ]] || { echo "✋ ConstraintError: --from and --ranges are required" >&2; exit 2; }
[[ -f "$FROM" ]] || { echo "✋ ConstraintError: no file at --from $FROM" >&2; exit 2; }
[[ "$IDEM" == "upsert" || "$IDEM" == "append" ]] || { echo "✋ ConstraintError: --idem must be upsert or append" >&2; exit 2; }
ROOT="$(git rev-parse --show-toplevel)"
inside_repo() { local abs; abs="$(realpath -m "$1")"; [[ "$abs" == "$ROOT"/* ]]; }
inside_repo "$FROM" || { echo "✋ ConstraintError: --from is outside the repo" >&2; exit 2; }
[[ -z "$INTO" ]] || inside_repo "$INTO" || { echo "✋ ConstraintError: --into is outside the repo" >&2; exit 2; }

# slice each range into a buffer
TOTAL="$(wc -l < "$FROM")"
BUF="$(mktemp)"; trap 'rm -f "$BUF"' EXIT
IFS=',' read -ra PARTS <<< "$RANGES"
for part in "${PARTS[@]}"; do
  a="${part%-*}"; b="${part#*-}"
  [[ "$b" == '$' ]] && b="$TOTAL"
  [[ "$a" =~ ^[0-9]+$ && "$b" =~ ^[0-9]+$ && "$a" -ge 1 && "$a" -le "$b" ]] || { echo "✋ ConstraintError: bad range '$part'" >&2; exit 2; }
  [[ "$b" -le "$TOTAL" ]] || { echo "✋ ConstraintError: range '$part' passes the end ($TOTAL lines)" >&2; exit 2; }
  sed -n "${a},${b}p" "$FROM" >> "$BUF"
done

# emit
if [[ -z "$INTO" ]]; then cat "$BUF"; exit 0; fi
mkdir -p "$(dirname "$INTO")"
if [[ "$IDEM" == "append" ]]; then cat "$BUF" >> "$INTO"; else cp "$BUF" "$INTO"; fi
echo "🐢 sliced $(wc -l < "$BUF") lines of $FROM ($RANGES) → $INTO ($IDEM)"
