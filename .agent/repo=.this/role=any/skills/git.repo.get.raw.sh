#!/usr/bin/env bash
######################################################################
# .what = print one file of another repo at a ref, raw: no tree, no line numbers
#
# .why  = a port needs the source text byte for byte, to diff it and copy it;
#         `rhx git.repo.get lines` prints it inside a tree with line numbers,
#         and a hand strip of that prefix is no paved command
#
# usage:
#   rhx git.repo.get.raw --in <org/repo> --ref <ref> --path <file> [--into <file>]
#
# guarantee:
#   - reads through `rhx git.repo.get lines`, so the same access rules hold
#   - strips only the tree and line-number prefix; the text is kept as is
#   - fails loud (exit 2) when the file is not found at that ref
######################################################################
set -euo pipefail

IN=""
REF="origin/main"
FILE=""
INTO=""
while [[ $# -gt 0 ]]; do
  case "$1" in
    --in) IN="$2"; shift 2 ;;
    --ref) REF="$2"; shift 2 ;;
    --path) FILE="$2"; shift 2 ;;
    --into) INTO="$2"; shift 2 ;;
    --help|-h)
      echo "usage: rhx git.repo.get.raw --in <org/repo> --ref <ref> --path <file> [--into <file>]"
      echo "  --in    the repo, as org/name"
      echo "  --ref   the git ref (default: origin/main)"
      echo "  --path  the one file to print"
      echo "  --into  write the text to this file in place of stdout"
      echo "example: rhx git.repo.get.raw --in uladkasach/nheuron --ref origin/direction/rhachet-efficiency --path .agent/x.sh --into .temp/x.sh"
      exit 0
      ;;
    --skill|--repo|--role) shift 2 ;;
    *) echo "✋ ConstraintError: unknown option: $1" | tee /dev/stderr; exit 2 ;;
  esac
done

if [[ -z "$IN" || -z "$FILE" ]]; then
  echo "✋ ConstraintError: --in and --path are required" | tee /dev/stderr
  echo "   └─ usage: rhx git.repo.get.raw --in <org/repo> --ref <ref> --path <file>" | tee /dev/stderr
  exit 2
fi

# read the file through the paved reader
OUT="$(rhx git.repo.get lines --in "$IN" --ref "$REF" --paths "$FILE")"

# keep only the numbered text lines, prefix stripped
RE='^   │  │ +[0-9]+: ?(.*)$'
TEXT=""
FOUND=0
while IFS= read -r line; do
  if [[ "$line" =~ $RE ]]; then
    TEXT+="${BASH_REMATCH[1]}"$'\n'
    FOUND=1
  fi
done <<<"$OUT"

if [[ $FOUND -eq 0 ]]; then
  echo "✋ ConstraintError: $FILE not found in $IN at $REF" | tee /dev/stderr
  exit 2
fi

if [[ -n "$INTO" ]]; then
  printf '%s' "$TEXT" >"$INTO"
  echo "🐢 wrote $FILE of $IN@$REF into $INTO"
  exit 0
fi
printf '%s' "$TEXT"
