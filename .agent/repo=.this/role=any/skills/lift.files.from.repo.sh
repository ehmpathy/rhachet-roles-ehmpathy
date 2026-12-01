#!/usr/bin/env bash
######################################################################
# .what = lift the files a peer repo's boot.yml names into this repo,
#         byte for byte, and prove each copy by sha256
#
# .why  = a role mod written downstream graduates upstream word for
#         word; a copy from rendered output is lossy, and a peer clone
#         is out of reach of ad hoc reads. this is the one paved path
#
# usage:
#   lift.files.from.repo.sh --from ahbode/rhachet-briefs-ahbode \
#     --ref origin/beav/feat-x --spec '.agent/repo=.mods/role=mechanic/boot.yml' \
#     --into src/domain.roles/mechanic                       # plan (default)
#   … --mode apply                                          # write every file
#   … --ref <sha> --mode verify                             # re-check, write naught
#   … --ref <sha> --mode diff                               # show each drift, write naught
#   … --wout 'skills/x/x.test.sh'                           # leave an entry out (repeatable)
#   … --only 'briefs/x.md.min' --mode apply                 # re-copy one file
#
# guarantee:
#   - reads the peer clone at ~/git/<org>/<repo>; never writes it
#   - --ref resolves to one commit sha, printed; every file is read at it
#   - each spec entry is relative to the spec's dir and lands at the same
#     path under --into; a `.md.min` beside a `.md` entry rides with it
#   - a spec with no briefs/ or skills/ entry, or a --wout that names none → exit 2;
#     each list item outside briefs/ and skills/ is named in the output, never lifted
#   - a list item under a `not:` key is no entry: counted in the output, never lifted
#   - a --wout on a `.md` drops its `.md.min` twin too
#   - apply checks every entry first: one absent at the ref → exit 2, no file written
#   - each copy keeps the source's exec bit; each pair is checked by sha256
#   - verify writes naught; any drift → exit 2 with the one-file fix
#   - diff writes naught; a unified diff per drifted file, source then
#     target, exit 0 (a read, never a verdict: verify is the gate)
#   - exit 0 = done, 1 = malfunction, 2 = bad input or drift
######################################################################
set -euo pipefail

# print an error block to stdout and to stderr (rule.require.skill-output-streams)
emit_both() {
  local block="$1"
  echo "$block"
  echo "$block" >&2
}

# sha256 of stdin, as hex; linux ships sha256sum, macos ships shasum
as_sha256() {
  if command -v sha256sum >/dev/null 2>&1; then
    sha256sum | cut -d' ' -f1
    return
  fi
  shasum -a 256 | cut -d' ' -f1
}

# the path a boot.yml list line names: drop the `- ` lead, an end-of-line `# comment`, and edge quotes
as_spec_entry() {
  echo "$1" | sed -E 's/^[[:space:]]*-[[:space:]]+//; s/[[:space:]]+#.*$//; s/^["'"'"']//; s/["'"'"']$//'
}

# the list lines of a boot.yml, split by tier: `--tier boot` emits each list line outside a
# `not:` key; `--tier not` emits each list line under one. a key at the same or a shallower
# indent than `not:` ends it; comment lines are skipped
as_spec_list_lines() {
  local tier="$1"
  awk -v tier="$tier" '
    /^[[:space:]]*#/ { next }
    /^[[:space:]]*[A-Za-z_]+:/ {
      match($0, /^[[:space:]]*/); indent = RLENGTH
      key = $0; sub(/^[[:space:]]*/, "", key); sub(/:.*/, "", key)
      if (inNot && indent <= notIndent) inNot = 0
      if (key == "not") { inNot = 1; notIndent = indent }
      next
    }
    /^[[:space:]]*-[[:space:]]+/ {
      if (tier == "not" && inNot) print
      if (tier == "boot" && !inNot) print
    }
  '
}

# the word for a count: one → the singular, else the plural
as_count_word() {
  if [[ "$1" -eq 1 ]]; then echo "$2"; return; fi
  echo "$3"
}

# a sha256 cut for display: first 8 and last 4 hex, or `absent` as is
as_hash_short() {
  if [[ "$1" == "absent" ]]; then echo "absent"; return; fi
  echo "${1:0:8}…${1: -4}"
}

# whether a value names a spec entry, or the `.md.min` twin of one
is_entry_or_twin() {
  local value="$1" entry
  for entry in "${ENTRIES[@]}"; do
    [[ "$value" == "$entry" || "$value" == "$entry.min" ]] && return 0
  done
  return 1
}

# the git file mode of one path at a commit (100644, 100755)
as_file_mode() {
  git -C "$1" ls-tree "$2" -- "$3" | awk '{print $1}'
}

FROM=""
REF=""
SPEC=""
INTO=""
MODE="plan"
ONLY=""
WOUTS=()
while [[ $# -gt 0 ]]; do
  case "$1" in
    --skill|--repo|--role) shift 2 ;; # forwarded by rhx; not ours
    --from) FROM="$2"; shift 2 ;;
    --ref) REF="$2"; shift 2 ;;
    --spec) SPEC="$2"; shift 2 ;;
    --into) INTO="$2"; shift 2 ;;
    --mode) MODE="$2"; shift 2 ;;
    --only) ONLY="$2"; shift 2 ;;
    --wout) WOUTS+=("$2"); shift 2 ;;
    --help|-h)
      sed -n '2,35p' "$0"
      exit 0
      ;;
    *)
      emit_both "$(printf '✋ ConstraintError: unknown arg %s\n   └─ see: rhx lift.files.from.repo --help' "$1")"
      exit 2
      ;;
  esac
done

# reject absent required args
reject_if_absent() {
  local flag="$1" value="$2"
  [[ -n "$value" ]] && return 0
  emit_both "$(printf '✋ ConstraintError: --%s is required\n   └─ usage: rhx lift.files.from.repo --from <org/repo> --ref <ref> --spec <boot.yml> --into <dir> [--mode plan|apply|verify|diff]' "$flag")"
  exit 2
}
reject_if_absent from "$FROM"
reject_if_absent ref "$REF"
reject_if_absent spec "$SPEC"
reject_if_absent into "$INTO"

# reject an unknown mode
if [[ "$MODE" != "plan" && "$MODE" != "apply" && "$MODE" != "verify" && "$MODE" != "diff" ]]; then
  emit_both "$(printf '✋ ConstraintError: --mode must be plan, apply, verify, or diff\n   └─ got: %s' "$MODE")"
  exit 2
fi

# reject a target outside this repo
REPO_ROOT="$(git rev-parse --show-toplevel)"
INTO_ABS="$(realpath -m "$INTO")"
if [[ "$INTO_ABS" != "$REPO_ROOT"/* ]]; then
  emit_both "$(printf '✋ ConstraintError: --into lies outside this repo\n   └─ path: %s' "$INTO_ABS")"
  exit 2
fi

# find the peer clone
CLONE="$HOME/git/$FROM"
if [[ ! -d "$CLONE/.git" ]] && [[ ! -f "$CLONE/.git" ]]; then
  emit_both "$(printf '🐢 bummer dude...\n\n✋ ConstraintError: no local clone of %s\n   └─ looked in: %s\n\n🥥 did you know?\n   ├─ see which clones are local: rhx git.repo.get repos --repos '"'"'%s/*'"'"'\n   └─ a clone is a human'"'"'s act; ask your human to clone it under ~/git/%s/, then rerun' "$FROM" "$CLONE" "${FROM%%/*}" "${FROM%%/*}")"
  exit 2
fi

# pin the ref to one commit
SHA="$(git -C "$CLONE" rev-parse --verify --quiet "${REF}^{commit}" || true)"
if [[ -z "$SHA" ]]; then
  emit_both "$(printf '✋ ConstraintError: ref not found in the clone\n   ├─ ref: %s\n   └─ clone: %s\n\n🥥 did you know?\n   ├─ the lift reads the local clone and never fetches; a ref pushed since the last fetch is absent here\n   └─ ask your human to fetch the clone, or name a ref it already has' "$REF" "$CLONE")"
  exit 2
fi
SHA_SHORT="${SHA:0:7}"

# read the spec at the pin
SPEC_DIR="$(dirname "$SPEC")"
SPEC_BODY="$(git -C "$CLONE" show "$SHA:$SPEC" 2>/dev/null || true)"
if [[ -z "$SPEC_BODY" ]]; then
  emit_both "$(printf '✋ ConstraintError: spec not found at the ref\n   ├─ spec: %s\n   └─ ref: %s (%s)\n\n🥥 did you know?\n   ├─ list the files at that ref to find the spec path\n   └─ rhx git.repo.get files --in %s --ref %s' "$SPEC" "$REF" "$SHA_SHORT" "$FROM" "$REF")"
  exit 2
fi

# split the spec's list lines: a `not:` item is kept out of the boot by the spec itself, so it is no lift entry
SPEC_BOOT_LINES="$(echo "$SPEC_BODY" | as_spec_list_lines boot)"
SPEC_NOT_LINES="$(echo "$SPEC_BODY" | as_spec_list_lines not)"

# collect the entries the spec names: list items under briefs/ or skills/
ENTRIES=()
while IFS= read -r LINE; do
  ENTRY="$(as_spec_entry "$LINE")"
  [[ -z "$ENTRY" ]] && continue
  if [[ "$ENTRY" == *"*"* ]]; then
    emit_both "$(printf '✋ ConstraintError: the spec names a glob; this skill lifts named files only\n   └─ entry: %s' "$ENTRY")"
    exit 2
  fi
  ENTRIES+=("$ENTRY")
done < <(echo "$SPEC_BOOT_LINES" | grep -E '^[[:space:]]*-[[:space:]]+["'"'"']?(briefs|skills)/' || true)

# collect the list items the spec names outside briefs/ or skills/; each is named in the output, never dropped in silence
IGNORED=()
while IFS= read -r LINE; do
  ENTRY="$(as_spec_entry "$LINE")"
  [[ -n "$ENTRY" ]] && IGNORED+=("$ENTRY")
done < <(echo "$SPEC_BOOT_LINES" | grep -E '^[[:space:]]*-[[:space:]]+' | grep -vE '^[[:space:]]*-[[:space:]]+["'"'"']?(briefs|skills)/' || true)

# collect the `not:` items; each is counted in the output, never dropped in silence
NOTS=()
while IFS= read -r LINE; do
  ENTRY="$(as_spec_entry "$LINE")"
  [[ -n "$ENTRY" ]] && NOTS+=("$ENTRY")
done < <(echo "$SPEC_NOT_LINES")

# reject a spec that names no file to lift: a pass over zero files proves naught
if [[ ${#ENTRIES[@]} -eq 0 ]]; then
  emit_both "$(printf '✋ ConstraintError: the spec names no briefs/ or skills/ entries\n   ├─ spec: %s\n   └─ ref: %s (%s)\n\n🥥 did you know?\n   ├─ --spec takes a boot.yml whose briefs: or skills: list the files to lift\n   └─ rhx git.repo.get lines --in %s --ref %s --paths %s' "$SPEC" "$REF" "$SHA_SHORT" "$FROM" "$REF" "$SPEC")"
  exit 2
fi

# reject a --wout that names no entry: an exclusion asked for must take effect
for W in "${WOUTS[@]+"${WOUTS[@]}"}"; do
  if ! is_entry_or_twin "$W"; then
    emit_both "$(printf '✋ ConstraintError: --wout names no entry of the spec\n   ├─ wout: %s\n   └─ an entry is relative to the spec dir, e.g. skills/x/x.sh' "$W")"
    exit 2
  fi
done

# add each `.md.min` twin that sits beside a `.md` entry at the pin
TWINS=()
for ENTRY in "${ENTRIES[@]}"; do
  [[ "$ENTRY" != *.md ]] && continue
  [[ " ${ENTRIES[*]} " == *" $ENTRY.min "* ]] && continue # the spec names it already
  if git -C "$CLONE" cat-file -e "$SHA:$SPEC_DIR/$ENTRY.min" 2>/dev/null; then
    TWINS+=("$ENTRY.min")
  fi
done
ALL=("${ENTRIES[@]}" "${TWINS[@]+"${TWINS[@]}"}")

# drop each --wout entry; narrow to --only
SKIPPED=()
KEPT=()
for ENTRY in "${ALL[@]}"; do
  SKIP="false"
  # a --wout on a `.md` drops its `.md.min` twin too, so a twin never lands without its source
  for W in "${WOUTS[@]+"${WOUTS[@]}"}"; do [[ "$ENTRY" == "$W" || "$ENTRY" == "$W.min" ]] && SKIP="true"; done
  if [[ "$SKIP" == "true" ]]; then SKIPPED+=("$ENTRY"); continue; fi
  if [[ -n "$ONLY" && "$ENTRY" != "$ONLY" ]]; then continue; fi
  KEPT+=("$ENTRY")
done
if [[ -n "$ONLY" && ${#KEPT[@]} -eq 0 ]]; then
  emit_both "$(printf '✋ ConstraintError: --only names no entry of the spec\n   ├─ only: %s\n   └─ an entry is relative to the spec dir, e.g. skills/x/x.sh' "$ONLY")"
  exit 2
fi

# count the twins among the kept entries, for the summary
TWINS_KEPT=0
for ENTRY in "${KEPT[@]+"${KEPT[@]}"}"; do [[ "$ENTRY" == *.md.min ]] && TWINS_KEPT=$((TWINS_KEPT + 1)); done

# check every kept entry exists at the pin, before any write
ABSENT=()
for ENTRY in "${KEPT[@]+"${KEPT[@]}"}"; do
  git -C "$CLONE" cat-file -e "$SHA:$SPEC_DIR/$ENTRY" 2>/dev/null || ABSENT+=("$ENTRY")
done
if [[ ${#ABSENT[@]} -gt 0 ]]; then
  BLOCK="$(printf '🐢 bummer dude...\n\n✋ ConstraintError: %s spec %s absent at the ref; no file written\n   ├─ ref: %s (%s)' "${#ABSENT[@]}" "$(as_count_word "${#ABSENT[@]}" entry entries)" "$REF" "$SHA_SHORT")"
  for A in "${ABSENT[@]}"; do BLOCK+="$(printf '\n   ├─ absent: %s' "$A")"; done
  BLOCK+="$(printf '\n   └─ searched under: %s/%s\n\n🥥 did you know?\n   ├─ the branch may have moved: rhx git.repo.get files --in %s --ref %s --paths '"'"'%s/**'"'"'\n   └─ or drop the entry from the lift: --wout '"'"'%s'"'"'' "$CLONE" "$SPEC_DIR" "$FROM" "$REF" "$SPEC_DIR" "${ABSENT[0]}")"
  emit_both "$BLOCK"
  exit 2
fi

# header shared by every mode
print_header() {
  echo "🐚 lift.files.from.repo ($MODE)"
  echo "   ├─ from: $FROM @ $REF"
  echo "   │  ├─ clone: ${CLONE/#$HOME/\~}"
  echo "   │  └─ pinned: $SHA_SHORT (verify with --ref $SHA_SHORT)"
  echo "   ├─ spec: $SPEC (${#ENTRIES[@]} entries)"
  local note_not="" note_ignored=""
  [[ ${#NOTS[@]} -gt 0 ]] && note_not="not lifted, under not: ${#NOTS[@]} $(as_count_word "${#NOTS[@]}" item items)"
  [[ ${#IGNORED[@]} -gt 0 ]] && note_ignored="not lifted, outside briefs/ and skills/: ${IGNORED[*]}"
  if [[ -n "$note_not" && -n "$note_ignored" ]]; then
    echo "   │  ├─ $note_not"
    echo "   │  └─ $note_ignored"
  fi
  if [[ -n "$note_not" && -z "$note_ignored" ]]; then echo "   │  └─ $note_not"; fi
  if [[ -z "$note_not" && -n "$note_ignored" ]]; then echo "   │  └─ $note_ignored"; fi
  echo "   ├─ into: $INTO"
}

# plan: list what would land
if [[ "$MODE" == "plan" ]]; then
  echo "🐢 heres the wave..."
  echo ""
  print_header
  echo "   ├─ files: ${#KEPT[@]} (incl. $TWINS_KEPT $(as_count_word "$TWINS_KEPT" ".min twin" ".min twins"))"
  for i in "${!KEPT[@]}"; do
    MARK="+"; [[ -f "$INTO_ABS/${KEPT[$i]}" ]] && MARK="~"
    if [[ $i -eq $((${#KEPT[@]} - 1)) ]]; then echo "   │  └─ $MARK ${KEPT[$i]}"; else echo "   │  ├─ $MARK ${KEPT[$i]}"; fi
  done
  [[ ${#SKIPPED[@]} -gt 0 ]] && echo "   ├─ skipped: ${SKIPPED[*]}"
  echo "   └─ plan only; rerun with --mode apply"
  exit 0
fi

# apply: write each file with its source bytes and exec bit
if [[ "$MODE" == "apply" ]]; then
  WRITTEN=0
  for ENTRY in "${KEPT[@]+"${KEPT[@]}"}"; do
    TARGET="$INTO_ABS/$ENTRY"
    mkdir -p "$(dirname "$TARGET")"
    # write beside the target, then move into place: a failed read never truncates the prior copy
    if ! git -C "$CLONE" show "$SHA:$SPEC_DIR/$ENTRY" > "$TARGET.lift.tmp"; then
      rm -f "$TARGET.lift.tmp"
      BLOCK="$(printf '💥 MalfunctionError: could not read the source at the pin; the lift stopped partway\n   ├─ entry: %s\n   └─ written before it: %s of %s' "$ENTRY" "$WRITTEN" "${#KEPT[@]}")"
      BLOCK+="$(printf '\n\n🥥 did you know?\n   └─ see which files match the pin: rhx lift.files.from.repo --from %s --ref %s --spec '"'"'%s'"'"' --into %s --mode verify' "$FROM" "$SHA_SHORT" "$SPEC" "$INTO")"
      emit_both "$BLOCK"
      exit 1
    fi
    FILEMODE="$(as_file_mode "$CLONE" "$SHA" "$SPEC_DIR/$ENTRY")"
    if [[ "$FILEMODE" == "100755" ]]; then chmod +x "$TARGET.lift.tmp"; else chmod -x "$TARGET.lift.tmp"; fi
    mv "$TARGET.lift.tmp" "$TARGET"
    WRITTEN=$((WRITTEN + 1))
  done
fi

# apply and verify: compare each pair by sha256
MATCHED=0
DRIFTS=()
for ENTRY in "${KEPT[@]+"${KEPT[@]}"}"; do
  SRC_HASH="$(git -C "$CLONE" show "$SHA:$SPEC_DIR/$ENTRY" | as_sha256)" || {
    emit_both "$(printf '💥 MalfunctionError: could not read the source at the pin\n   └─ entry: %s' "$ENTRY")"
    exit 1
  }
  TGT_HASH="absent"
  [[ -f "$INTO_ABS/$ENTRY" ]] && TGT_HASH="$(as_sha256 < "$INTO_ABS/$ENTRY")"
  if [[ "$SRC_HASH" == "$TGT_HASH" ]]; then
    MATCHED=$((MATCHED + 1))
  else
    DRIFTS+=("$ENTRY|$SRC_HASH|$TGT_HASH")
  fi
done

# diff: show each drift as source → target; a read, so exit 0
if [[ "$MODE" == "diff" ]]; then
  echo "🐢 heres the wave..."
  echo ""
  print_header
  echo "   └─ drifted: ${#DRIFTS[@]} of ${#KEPT[@]}"
  for D in "${DRIFTS[@]+"${DRIFTS[@]}"}"; do
    E="${D%%|*}"
    TGT="$INTO_ABS/$E"
    [[ -f "$TGT" ]] || TGT="/dev/null"
    echo ""
    # diff exits 1 on a difference, the expected case; 2 or more is a fault
    diff -u --label "source: $E @ $SHA_SHORT" --label "target: $INTO/$E" \
      <(git -C "$CLONE" show "$SHA:$SPEC_DIR/$E") "$TGT" || [[ $? -eq 1 ]] || {
      emit_both "$(printf '💥 MalfunctionError: diff failed\n   └─ entry: %s' "$E")"
      exit 1
    }
  done
  exit 0
fi

# drift: name each file, both hashes, and the one-file fix
if [[ ${#DRIFTS[@]} -gt 0 ]]; then
  BLOCK="$(printf '🐢 bummer dude...\n\n✋ ConstraintError: %s %s drifted from the source at %s' "${#DRIFTS[@]}" "$(as_count_word "${#DRIFTS[@]}" file files)" "$SHA_SHORT")"
  for D in "${DRIFTS[@]}"; do
    IFS='|' read -r E S T <<< "$D"
    BLOCK+="$(printf '\n   ├─ %s\n   │  ├─ source: %s\n   │  └─ target: %s' "$E" "$(as_hash_short "$S")" "$(as_hash_short "$T")")"
  done
  FIRST="${DRIFTS[0]%%|*}"
  # a drift may be a deviation the lifter meant, so the read comes first and the overwrite second
  BLOCK+="$(printf '\n   └─ matched: %s of %s\n\n🥥 did you know?\n   ├─ 1. read each drift first; one may be a deviation you meant (then --wout it):\n   │     rhx lift.files.from.repo --from %s --ref %s --spec '"'"'%s'"'"' --into %s --mode diff\n   └─ 2. a drift you did not mean? re-copy one file at a time, from the first:\n         rhx lift.files.from.repo --from %s --ref %s --spec '"'"'%s'"'"' --into %s --only '"'"'%s'"'"' --mode apply' "$MATCHED" "${#KEPT[@]}" "$FROM" "$SHA_SHORT" "$SPEC" "$INTO" "$FROM" "$SHA_SHORT" "$SPEC" "$INTO" "$FIRST")"
  emit_both "$BLOCK"
  exit 2
fi

# done
echo "🐢 shell yeah"
echo ""
print_header
echo "   └─ summary"
[[ "$MODE" == "apply" ]] && echo "      ├─ written: ${#KEPT[@]} (incl. $TWINS_KEPT $(as_count_word "$TWINS_KEPT" ".min twin" ".min twins"))"
if [[ ${#SKIPPED[@]} -gt 0 ]]; then
  echo "      ├─ matched by sha256: $MATCHED of ${#KEPT[@]}"
  echo "      └─ skipped: ${#SKIPPED[@]} (--wout ${SKIPPED[*]})"
else
  echo "      └─ matched by sha256: $MATCHED of ${#KEPT[@]}"
fi
