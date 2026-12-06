#!/usr/bin/env bash
######################################################################
# .what = markers subcommand for declapract.upgrade skill
#
# .why  = declapract leaves `@declapract:review` markers where a codemod
#         could not decide. this lists each one left in source, so a
#         route guard can refuse passage while any stands
#
# scope:
#   - tracked files + untracked files that are not gitignored
#   - hidden dirs count (.husky/, .github/, src/.test/): git grep skips none
#   - minus .route/, .behavior/, .agent/ at any depth (route yields quote markers)
#   - minus node_modules/ at any depth (deps, even where gitignore omits it)
#   - minus *.md (no emitter writes markdown; a .md line only mentions one)
#   - a line counts only where the marker opens a comment or a json key:
#     `//`, `/*`, `/**`, ` *` (jsdoc), `#`, or `"@declapract:review":`
#
# guarantee:
#   ✔ read-only
#   ✔ prints `passed:` and `reason:` first (a guard judge reads them)
#   ✔ exit 0 = no marker stands
#   ✔ exit 2 = one or more stand, or not a git repo
#   ✔ exit 1 = git absent, or git grep faulted (never read as a pass)
######################################################################

# note: this file is sourced by declapract.upgrade.sh
# SKILL_DIR and output fns are already available

######################################################################
# transformers
######################################################################

# .what = the judge's reason for a refusal, with the verb matched to the count
# .note = it names no stone: one judge guards more than one stone, and
#         each stone's own text says where the work goes
# usage: as_marker_reason count=<n>
as_marker_reason() {
  local count=""
  local "$@"
  local noun_verb="markers stand"
  if [[ "$count" -eq 1 ]]; then
    noun_verb="marker stands"
  fi
  echo "$count @declapract:review $noun_verb — fix or remove each, then re-run"
}

# .what = render one `git grep -n` line as a tree entry: `file:line`, then the marker text
# .note = the split takes the first `:<digits>:`, so a path that contains a colon
#         then digits would misread; no emitter writes such a path
# usage: print_marker_entry grep_line=<file:line:text> is_last=<true|false>
print_marker_entry() {
  local grep_line="" is_last=""
  local "$@"
  local file="$grep_line" lineno="?" text=""
  if [[ "$grep_line" =~ ^([^:]+):([0-9]+):(.*)$ ]]; then
    file="${BASH_REMATCH[1]}"
    lineno="${BASH_REMATCH[2]}"
    text="${BASH_REMATCH[3]}"
  fi

  # trim the indent: cut the longest prefix of whitespace
  local indent_found="${text%%[![:space:]]*}"
  text="${text#"$indent_found"}"

  # the last entry closes the tree
  local branch="├─" indent="│  "
  if [[ "$is_last" == "true" ]]; then
    branch="└─"
    indent="   "
  fi
  echo "      $branch $file:$lineno"
  echo "      $indent└─ $text"
}

######################################################################
# check prerequisites
######################################################################

# halt if git itself is absent: a system fault, never "not a git repo"
if ! command -v git > /dev/null; then
  {
    print_turtle_header "bummer dude..."
    echo "💥 MalfunctionError: git not found on PATH"
    echo "   └─ fix: install git, then re-run"
    echo "      └─ rhx declapract.upgrade markers"
  } | print_to_both_streams
  exit 1
fi

# reject if cwd is not inside a git repo
if ! git rev-parse --is-inside-work-tree > /dev/null 2>&1; then
  {
    print_turtle_header "bummer dude..."
    echo "✋ ConstraintError: not a git repo"
    echo "   ├─ cwd: $PWD"
    echo "   └─ fix: open a shell inside the repo to scan, then re-run"
    echo "      └─ rhx declapract.upgrade markers"
  } | print_to_both_streams
  exit 2
fi

REPO_ROOT=""
REPO_ROOT="$(git rev-parse --show-toplevel)" || {
  {
    print_turtle_header "bummer dude..."
    echo "💥 MalfunctionError: could not read the repo root"
    echo "   ├─ cwd: $PWD"
    echo "   └─ fix: ask your sponsor to inspect the repo for the fault and repair it, then re-run"
    echo "      └─ rhx declapract.upgrade markers"
  } | print_to_both_streams
  exit 1
}

######################################################################
# scan for markers
######################################################################

# a marker opens a comment (// /* /** * #) or a json key, after indent
MARKER_PATTERN='^[[:space:]]*((//|/\*+|\*|#)[[:space:]]*@declapract:review|"@declapract:review"[[:space:]]*:)'

GREP_EXIT=0
GREP_OUT=$(
  git -C "$REPO_ROOT" -c core.quotepath=off grep --untracked -n -I -E "$MARKER_PATTERN" -- . \
    ':(exclude,glob)**/.route/**' \
    ':(exclude,glob)**/.behavior/**' \
    ':(exclude,glob)**/.agent/**' \
    ':(exclude,glob)**/node_modules/**' \
    ':(exclude)*.md'
) || GREP_EXIT=$?

# git grep exits 1 on no match; any other nonzero is a malfunction
if [[ "$GREP_EXIT" -gt 1 ]]; then
  {
    print_turtle_header "bummer dude..."
    echo "💥 MalfunctionError: git grep failed (exit $GREP_EXIT)"
    echo "   ├─ cwd: $REPO_ROOT"
    echo "   └─ fix: ask your sponsor to inspect the repo for the fault and repair it, then re-run"
    echo "      └─ rhx declapract.upgrade markers"
  } | print_to_both_streams
  exit 1
fi

# .note = the array is read only when non-empty, since bash < 4.4 treats an
#         empty array as unbound under `set -u`
MARKER_COUNT=0
if [[ -n "$GREP_OUT" ]]; then
  mapfile -t MARKER_LINES <<< "$GREP_OUT"
  MARKER_COUNT=${#MARKER_LINES[@]}
fi

######################################################################
# report: none stand
######################################################################

if [[ "$MARKER_COUNT" -eq 0 ]]; then
  print_turtle_header "shell yeah!"
  print_tree_start "declapract.upgrade markers"
  echo "   ├─ passed: true"
  echo "   ├─ reason: no @declapract:review markers stand"
  echo "   └─ markers"
  echo "      └─ (none)"
  exit 0
fi

######################################################################
# report: some stand
######################################################################

REASON="$(as_marker_reason count="$MARKER_COUNT")"

{
  print_turtle_header "bummer dude..."
  echo "✋ ConstraintError: @declapract:review markers stand, so the route may not pass"
  echo ""
  print_tree_start "declapract.upgrade markers"
  echo "   ├─ passed: false"
  echo "   ├─ reason: $REASON"
  echo "   └─ markers"
  for i in "${!MARKER_LINES[@]}"; do
    # the last marker closes the tree
    MARKER_IS_LAST="false"
    if [[ "$i" -eq $((MARKER_COUNT - 1)) ]]; then
      MARKER_IS_LAST="true"
    fi
    print_marker_entry grep_line="${MARKER_LINES[$i]}" is_last="$MARKER_IS_LAST"
  done
  echo ""
  echo "🥥 did you know?"
  echo "   ├─ the scan covers the whole tree, so a marker inherited from main counts too"
  echo "   ├─ each marker names its own fix: fix it in code, then delete the marker line"
  echo "   ├─ a marker that misfired: delete it, write a one-line why, and open an issue on ehmpathy/declapract-typescript-ehmpathy"
  echo "   └─ rhx declapract.upgrade markers"
} | print_to_both_streams
exit 2
