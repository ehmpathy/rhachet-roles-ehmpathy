#!/usr/bin/env bash
######################################################################
# .what = turtle vibes output helpers for git.commit skills
#
# .why  = consistent, fun output format across all git.commit commands
#
# usage:
#   source output.sh
#   print_turtle_header "cowabunga!"
#   print_tree_start "git.commit.set"
#   print_tree_branch "commit"
#   print_tree_leaf "header" "fix(api): validate input"
######################################################################

# escape a string for safe interpolation into a JSON string literal
# usage: safe=$(escape_json_string "$raw")
# .why = emit_error and emit_pr_open_guide build `{"error":"%s"}` on the
#        --output json path, and git.commit.set parses that via jq. a raw gh
#        error text with a `"`, `\`, or newline would emit invalid JSON and
#        break the jq parse under `set -o pipefail`. escape backslash, then
#        double-quote, then fold newlines/tabs; centralized so every json
#        call site (plan json included) shares one escape.
escape_json_string() {
  local raw="$1"
  raw="${raw//\\/\\\\}"
  raw="${raw//\"/\\\"}"
  raw="${raw//$'\n'/\\n}"
  raw="${raw//$'\r'/\\r}"
  raw="${raw//$'\t'/\\t}"
  printf '%s' "$raw"
}

# one-line excerpt of a value a tool printed, cut at 80 chars by default
# usage: excerpt=$(as_value_excerpt "$value" [width])
# .why = a refusal names what it could not read in one tree leaf: newlines
#        collapse to spaces, and a cut value ends in …; one home for the
#        release status refusal and the push pr-find refusal
# .note = a cause gh wrote for a human (its stderr) takes a wider cut, so its
#         reason survives whole while an html error body stays bounded
as_value_excerpt() {
  local value="$1"
  local width="${2:-80}"
  local excerpt="${value:0:$width}"
  [[ ${#value} -gt $width ]] && excerpt="${excerpt}…"
  printf '%s' "${excerpt//$'\n'/ }"
}

# the cause in gh's stderr, without gh's own `hint:` lines
# usage: cause=$(as_gh_stderr_cause "$stderr")
# .why = gh may print a hint block before its fault; an 80-char excerpt of the
#        raw stderr then shows the hint and loses the cause. when every line is
#        a hint, the raw stderr is kept, so the cause is never blank
as_gh_stderr_cause() {
  local stderr="$1"
  local cause="" line
  while IFS= read -r line; do
    [[ -z "${line// /}" || "$line" == hint:* ]] && continue
    cause+="${cause:+$'\n'}$line"
  done <<< "$stderr"
  printf '%s' "${cause:-$stderr}"
}

# emit a block to BOTH stdout and stderr
# usage: emit_both "$(print_turtle_header "bummer dude"; print_tree_start "x")"
#
# .why = failure output must land on both streams
#        (rule.require.skill-output-streams), and the obvious form for that
#        — `{ ... } | tee /dev/stderr` — is unreliable: under piped stdio,
#        /dev/stderr is not always an openable device and tee errors "No
#        such device". the usual patch is to append `|| true`, which then
#        ALSO swallows a genuine tee failure — so the output a human was
#        promised can vanish with no signal at all (rule.forbid.failhide).
#
# .why = two explicit echoes have neither problem: no device to open, no
#        pipeline status to paper over. this lesson was first paid for in
#        pretooluse.forbid-cross-repo-access.sh, which keeps its own local
#        copy on purpose — it runs on a tight time budget and declines to source
#        a whole library for one function. every skill that already sources
#        this file should use THIS one.
emit_both() {
  local block="$1"
  echo "$block"
  echo "$block" >&2
}

# print turtle emoji + phrase
# usage: print_turtle_header "cowabunga!"
print_turtle_header() {
  local phrase="$1"
  echo "🐢 $phrase"
  echo ""
}

# print tree root with shell emoji
# usage: print_tree_start "git.commit.set"
print_tree_start() {
  local command="$1"
  echo "🐚 $command"
}

# print a coconut hint block — the optional next move a human may take
#
# usage: print_coconut_hint "a worktree belongs to one repo, so name it with --in" \
#                           "rhx git.repo.get lines --in <org>/<repo> --tree feat/x"
#
# usage: print_coconut_hint "they name two sources, so pick one" \
#                           "rhx git.repo.get lines --ref origin/main  # committed" \
#                           "rhx git.repo.get lines --tree feat/x      # inflight"
#
# .why = a fix stated as bare prose sits in the same visual register as the
#        error above it, so a reader who scans for "what do i do now" must
#        read the diagnosis to find the remedy. the 🥥 is a landmark: the eye
#        lands on it and the command is what they read first
#        (rule.require.coconut-hints).
# .why = it takes the affordance and the commands as args rather than free
#        text, because the shape is the point — one plain-words line for what
#        you CAN do, then the copy-pasteable lines to do it with. a caller that
#        hand-rolls the block drifts from that shape.
# .why = variadic on the commands, because some fixes are a genuine choice
#        between two paths (--ref vs --tree). to force those into one line
#        would hide an option; to let the caller hand-roll a second block
#        would fork the shape.
print_coconut_hint() {
  local affordance="$1"
  shift

  echo ""
  echo "🥥 did you know?"
  echo "   ├─ $affordance"

  # every command but the last takes ├─; the last closes the block with └─
  local total=$#
  local index=0
  local command
  for command in "$@"; do
    index=$((index + 1))
    if [[ $index -eq $total ]]; then
      echo "   └─ $command"
    else
      echo "   ├─ $command"
    fi
  done
}

# print tree branch (has children)
# usage: print_tree_branch "commit" [is_last]
print_tree_branch() {
  local label="$1"
  local is_last="${2:-false}"
  if [[ "$is_last" == "true" ]]; then
    echo "   └─ $label"
  else
    echo "   ├─ $label"
  fi
}

# print tree leaf (no children, with value)
# usage: print_tree_leaf "header" "fix(api): validate" [prefix] [is_last]
print_tree_leaf() {
  local key="$1"
  local value="$2"
  local prefix="${3:-│  }"
  local is_last="${4:-false}"
  if [[ "$is_last" == "true" ]]; then
    echo "${prefix}└─ $key: $value"
  else
    echo "${prefix}├─ $key: $value"
  fi
}

# print nested tree leaf (deeper nesting)
# usage: print_nested_leaf "remaining" "2 (push: blocked)" [is_last]
print_nested_leaf() {
  local key="$1"
  local value="$2"
  local is_last="${3:-true}"
  if [[ "$is_last" == "true" ]]; then
    echo "   └─ $key: $value"
  else
    echo "   ├─ $key: $value"
  fi
}

# print a CONSTRAINT error in tree format — the caller must fix it (exit 2)
# usage: print_tree_constraint "no commit uses left"
#
# .why two leaves, never one with a class arg = the class is the whole point
#        of the header (rule.require.qualified-error-headers): a reader must
#        tell from the first line WHO must act. a leaf per class makes the
#        call site name it; an unqualified leaf would let a site omit it.
# .why the class follows the exit code beside the call = ✋ ConstraintError
#        pairs with exit 2, 💥 MalfunctionError with exit 1
#        (rule.require.exit-code-semantics). a site whose glyph and exit
#        disagree is a defect.
print_tree_constraint() {
  local message="$1"
  echo "   └─ ✋ ConstraintError: $message"
}

# render a malformed invocation on the family frame, on both streams
# usage: emit_usage_refusal --skill "git.commit.uses" --message "unknown option: --x"
#        then the caller exits 2
#
# .why = an unknown option or an absent command is a refusal like any other;
#        one frame keeps every skill on one refusal shape, and the coconut
#        names --help rather than a raw usage dump below the tree
emit_usage_refusal() {
  local skill="" message=""
  while [[ $# -gt 0 ]]; do
    case "$1" in
      --skill) skill="$2"; shift 2 ;;
      --message) message="$2"; shift 2 ;;
      *) shift ;;
    esac
  done
  emit_both "$(
    print_turtle_header "bummer dude..."
    print_tree_start "$skill"
    print_tree_constraint "$message"
    print_coconut_hint \
      "see every form $skill takes, with examples" \
      "rhx $skill --help"
  )"
}

# print a MALFUNCTION error in tree format — the system must be fixed (exit 1)
# usage: print_tree_malfunction "git commit failed"
print_tree_malfunction() {
  local message="$1"
  echo "   └─ 💥 MalfunctionError: $message"
}

# render a skill defect on the family frame, on both streams
# usage: emit_skill_defect --skill "git.commit.operations" --message "meter read with no scope"
#        then the caller exits 1
#
# .why = a defect in the skill itself is a malfunction like any other; a bare
#        column-0 line would break the one frame every other error rides
emit_skill_defect() {
  local skill="" message=""
  while [[ $# -gt 0 ]]; do
    case "$1" in
      --skill) skill="$2"; shift 2 ;;
      --message) message="$2"; shift 2 ;;
      *) shift ;;
    esac
  done
  emit_both "$(
    print_turtle_header "bummer dude..."
    print_tree_start "$skill"
    print_tree_malfunction "$message"
    echo ""
    echo "   a defect in the skill, never the caller's input; report it upstream"
  )"
}

# print raw git output as a sub.bucket, under a `└─ git.output` branch
# opens with ├─, content with │, closes with └─; ANSI + control chars stripped
# usage: echo "   └─ git.output"; print_git_output_tree "$GIT_OUTPUT"
#
# .why here = the commit and rebase families both relay raw git output;
#             one renderer keeps one shape (rule.prefer.most-common-denominator)
print_git_output_tree() {
  local git_output="$1"

  # split on newlines and carriage returns; drop ANSI escapes + control chars
  local cleaned
  cleaned=$(echo "$git_output" | \
    sed 's/\x1b\[[0-9;]*[A-Za-z]//g' | \
    tr '\r' '\n' | \
    sed 's/[[:cntrl:]]//g')

  # collect non-empty lines
  local lines=()
  while IFS= read -r line; do
    if [[ -n "$line" ]]; then
      lines+=("$line")
    fi
  done <<< "$cleaned"

  # print sub.bucket: open, blank, content, blank, close
  if [[ ${#lines[@]} -gt 0 ]]; then
    echo "      ├─"
    echo "      │"
    for line in "${lines[@]}"; do
      echo "      │  $line"
    done
    echo "      │"
    echo "      └─"
  fi
}

# print an UNQUALIFIED error in tree format
#
# ⚠️ .note = for skills OUTSIDE git.commit that source this file and are not
#         yet migrated (`git.stage.add`). no git.commit skill
#         calls it — they name the class via the two leaves above. the
#         migration of the rest is caught in
#         `.dream/v2026_09_27.fix.qualified-error-headers-beyond-git-commit.md`.
print_tree_error() {
  local message="$1"
  echo "   └─ error: $message"
}

# print tip in dim/muted style
# usage: print_tip "'rhx git.commit.uses del' does the same"
print_tip() {
  local text="$1"
  # \033[2m = dim, \033[0m = reset
  echo -e "   └─ \033[2mtip: $text\033[0m"
}

# pure check: is a value one of the allowed choices? no output, no exit — so the
# membership test is reusable on its own (e.g. a silent branch) without the error
# I/O that validate_enum_arg layers on top (rule.prefer.decomposable-architecture).
# usage: if is_arg_in_enum "$VALUE" choice1 choice2 ...; then ...
is_arg_in_enum() {
  local value="$1"
  shift

  local choice
  for choice in "$@"; do
    [[ "$value" == "$choice" ]] && return 0
  done
  return 1
}

# pure transformer: build the "'a' or 'b'" choice list from the allowed values.
# echoes the list; no exit — so the human-visible list stays reusable and
# testable apart from the guard that emits it.
# usage: list=$(get_enum_choice_list choice1 choice2 ...)
get_enum_choice_list() {
  local list=""
  local choice
  for choice in "$@"; do
    if [[ -z "$list" ]]; then
      list="'$choice'"
    else
      list="$list or '$choice'"
    fi
  done
  echo "$list"
}

# validate an enum-valued flag; on mismatch emit the error (+ optional usage
# line) to BOTH streams and exit 2 (skill-output-streams + exit-code-semantics).
# composes the pure membership check + pure list build with the error I/O, so
# callers get one ergonomic guard while the check and list stay side-effect-free
# and reusable. collapses the copy-pasted --mode/--output/--unstaged/--auth guards
# into one source, so a future text or behavior change cannot drift between them.
# usage: validate_enum_arg "$VALUE" "--flag" "$USAGE_OR_EMPTY" valid1 valid2 ...
validate_enum_arg() {
  local value="$1"
  local flag="$2"
  local usage="$3"
  shift 3

  # accept when the value is one of the allowed choices (pure check)
  if is_arg_in_enum "$value" "$@"; then
    return 0
  fi

  # emit the error (and any usage line) to both streams, then fail fast
  local err="✋ ConstraintError: $flag must be $(get_enum_choice_list "$@")"
  [[ -n "$usage" ]] && err="$err
$usage"
  echo "$err"
  echo "$err" >&2
  exit 2
}
