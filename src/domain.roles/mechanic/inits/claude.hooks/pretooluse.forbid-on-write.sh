#!/usr/bin/env bash
######################################################################
# .what = PreToolUse hook for Write and Edit: one process judges a clean write in-shell, at
#         zero forks; any other write runs the three write checks it absorbed
#
# .why  = every Write and Edit paid three hooks: the gerund scan, the blocklist scan, and the
#         /tmp gate. each started bash, read the payload with jq, and the two term scans read
#         their jsonc with sed and jq: 21 process starts, 34 forks for a write that trips none
#         of them (rhx measure.hook.starts, three hooks summed)
#
# .how  = a proof, then a verdict:
#         - the payload is the plain shape, the tool is Write or Edit, the path is not /tmp, the
#           text to scan has no gerund the allowlist misses, and no blocklist term can match
#           => exit 0, silent
#         - any doubt => run the three checks, each on the same payload, and merge their
#           verdicts as the dispatcher merges separate rules (_absorbed.chain.lib.sh)
#
# absorbs:
#   - pretooluse.forbid-terms.gerunds, pretooluse.forbid-terms.blocklist, and the Write|Edit
#     half of pretooluse.forbid-tmp-writes (it stays registered on Read|Bash). each stays a
#     file with its own suite; this hook never blocks on its own
#
# proofs (each an over-approximation: a doubt costs the chain, never a verdict):
#   - gerunds: each camel piece that ends in "ing" (the pieces the stock sed split yields) is
#     in the allowlist. a word with a non-ascii byte and "ing" is doubt
#   - blocklist: each term is an alternation of literal chars with `x?` and `(lit)?` optionals;
#     its longest required literal (a needle) is absent from the text, case-insensitive. any
#     other term shape, or a text with a char whose case lands in ascii (K Kelvin, long s,
#     dotted and dotless i), is doubt
#   - /tmp: the path is neither /tmp nor under it
#
# assumes:
#   - ascii ranges: `[a-z]` and `[A-Z]` in sed and grep span ascii letters alone, as in the C
#     locale and in glibc 2.28+ for every locale. on an older glibc collation the stock gerund
#     hook splits words another way
#
# cache:
#   - the needles and the allowlist words, read once by jq, land in
#     <repo>/.agent/.cache/repo=ehmpathy/role=mechanic/skill=forbid-on-write/, valid while
#     newer than both jsonc files; with no .claude dir above the cwd, no cache is written
######################################################################

# fail closed on a crash: claude code reads any PreToolUse exit but 2 as a permit
trap '' PIPE
trap 'hook_exit=$?; if [[ $hook_exit -ne 0 && $hook_exit -ne 2 ]]; then hook_crash="💥 MalfunctionError: forbid-on-write hook crashed (exit $hook_exit); the write stays blocked — retry once; if it recurs, report the defect to the ehmpathy mechanic role repo"; printf "%s\n" "$hook_crash" || true; printf "%s\n" "$hook_crash" >&2 || true; exit 2; fi' EXIT

# the hook's start, by the clock builtin: the doubt path bounds its chain from it
printf -v FAST_HOOK_STARTED_AT '%(%s)T' -1
FAST_HOOK_SELF="${BASH_SOURCE[0]}"
FAST_HOOK_DIR="${FAST_HOOK_SELF%/*}"
[[ "$FAST_HOOK_DIR" == "$FAST_HOOK_SELF" ]] && FAST_HOOK_DIR="."
FAST_BLOCKLIST_FILE="$FAST_HOOK_DIR/terms.blocklist.jsonc"
FAST_ALLOWLIST_FILE="$FAST_HOOK_DIR/terms.gerunds.allowlist.jsonc"

# the payload, read with a builtin; end newlines cut, as `$(cat)` cuts them
FAST_STDIN=""
IFS= read -r -d '' FAST_STDIN || true
FAST_STDIN_RAW="$FAST_STDIN"
while [[ "$FAST_STDIN" == *$'\n' ]]; do FAST_STDIN="${FAST_STDIN%$'\n'}"; done

# byte-wise matches for the proof; the chain runs under the caller's own locale
FAST_LC_SET="${LC_ALL+x}"
FAST_LC="${LC_ALL-}"
LC_ALL=C

######################################################################
# payload: a compact json object of flat pairs, one of which may be a flat object
######################################################################

# read one json string at FAST_REST: sets FAST_STR (still escaped, with stand-in bytes) and advances
# .note = `%%"*` and a cut by length are each one pass; a `#*"` would rescan per char
fast_read_string() {
  [[ "${FAST_REST:0:1}" == '"' ]] || return 1
  FAST_REST="${FAST_REST:1}"
  [[ "$FAST_REST" == *'"'* ]] || return 1
  FAST_STR="${FAST_REST%%\"*}"
  FAST_REST="${FAST_REST:${#FAST_STR}+1}"
}

# read one scalar at FAST_REST: true, false, null, or a number; advances
fast_read_scalar() {
  local re='^(true|false|null|-?(0|[1-9][0-9]*)(\.[0-9]+)?([eE][-+]?[0-9]+)?)'
  [[ "${FAST_REST:0:40}" =~ $re ]] || return 1
  FAST_REST="${FAST_REST:${#BASH_REMATCH[1]}}"
}

# decode one string read by fast_read_string, as `jq -r` decodes it: \n \t \/ and the two
# stand-in bytes; any other escape (\u \r \b \f) is doubt
fast_decode() {
  local s="$1"
  s="${s//\\n/$'\n'}"
  s="${s//\\t/$'\t'}"
  s="${s//\\\//\/}"
  [[ "$s" != *\\* ]] || return 1
  s="${s//$'\x01'/\\}"
  s="${s//$'\x02'/\"}"
  FAST_DECODED="$s"
}

# parse the payload: sets FAST_TOOL, FAST_PATH, FAST_TEXT_RAW (the scanned field, escaped), and
# FAST_TEXT_KIND (absent | string); nonzero on any other shape
fast_parse_payload() {
  local p="$1" key kind depth=top seen=" " tool_raw="" path_raw="" content_raw="" new_raw=""
  local has_content=0 has_new=0 has_tool=0 has_input=0
  # raw control chars are invalid json; with none, the two stand-in bytes cannot collide
  [[ "$p" != *[[:cntrl:]]* ]] || return 1
  p="${p//\\\\/$'\x01'}"
  p="${p//\\\"/$'\x02'}"
  # every escape left must be valid json, else jq refuses the payload
  local check="${p//\\[\/bfnrt]/}"
  check="${check//\\u[0-9a-fA-F][0-9a-fA-F][0-9a-fA-F][0-9a-fA-F]/}"
  [[ "$check" != *\\* ]] || return 1
  [[ "${p:0:1}" == '{' ]] || return 1
  FAST_REST="${p:1}"
  [[ "${FAST_REST:0:1}" != '}' ]] || return 1
  while :; do
    fast_read_string || return 1
    key="$FAST_STR"
    [[ "$key" != *[\\$'\x01'$'\x02']* ]] || return 1
    [[ "${FAST_REST:0:1}" == ':' ]] || return 1
    FAST_REST="${FAST_REST:1}"
    # a duplicate key: jq takes the last; doubt
    [[ "$seen" != *" $depth.$key "* ]] || return 1
    seen+="$depth.$key "
    # the value's kind, from its first char: a string, the tool_input object, or a scalar
    kind=scalar
    [[ "${FAST_REST:0:1}" == '"' ]] && kind=string
    [[ "${FAST_REST:0:1}" == '{' && "$depth" == top ]] && kind=object
    if [[ "$kind" == string ]]; then
      fast_read_string || return 1
      if [[ "$depth" == top && "$key" == tool_name ]]; then tool_raw="$FAST_STR"; has_tool=1; fi
      if [[ "$depth" == input && "$key" == file_path ]]; then path_raw="$FAST_STR"; fi
      if [[ "$depth" == input && "$key" == content ]]; then content_raw="$FAST_STR"; has_content=1; fi
      if [[ "$depth" == input && "$key" == new_string ]]; then new_raw="$FAST_STR"; has_new=1; fi
    fi
    if [[ "$kind" == object ]]; then
      [[ "$key" == tool_input ]] || return 1
      has_input=1
      FAST_REST="${FAST_REST:1}"
      depth=input
      # a nonempty object: its first pair comes next
      [[ "${FAST_REST:0:1}" == '}' ]] || continue
      FAST_REST="${FAST_REST:1}"
      depth=top
    fi
    if [[ "$kind" == scalar ]]; then
      # a scalar where a field this hook reads is owed is doubt
      [[ "$key" != tool_name && "$key" != tool_input && "$key" != file_path && "$key" != content && "$key" != new_string ]] || return 1
      fast_read_scalar || return 1
    fi
    # after a value: the next pair, or the close of its object
    while [[ "${FAST_REST:0:1}" == '}' ]]; do
      FAST_REST="${FAST_REST:1}"
      if [[ "$depth" == input ]]; then depth=top; continue; fi
      [[ -z "$FAST_REST" ]] || return 1
      depth=done
      break
    done
    [[ "$depth" == done ]] && break
    [[ "${FAST_REST:0:1}" == ',' ]] || return 1
    FAST_REST="${FAST_REST:1}"
  done
  [[ "$has_tool" == 1 && "$has_input" == 1 ]] || return 1
  fast_decode "$tool_raw" || return 1
  FAST_TOOL="$FAST_DECODED"
  fast_decode "$path_raw" || return 1
  FAST_PATH="$FAST_DECODED"
  FAST_TEXT_KIND=absent
  FAST_TEXT_RAW=""
  if [[ "$FAST_TOOL" == Write && "$has_content" == 1 ]]; then FAST_TEXT_KIND=string; FAST_TEXT_RAW="$content_raw"; fi
  if [[ "$FAST_TOOL" == Edit && "$has_new" == 1 ]]; then FAST_TEXT_KIND=string; FAST_TEXT_RAW="$new_raw"; fi
  return 0
}

######################################################################
# terms: the blocklist needles and the gerund allowlist, cached
######################################################################

# the longest required literal of one blocklist branch: sets FAST_NEEDLE; nonzero for a shape
# this proof does not read
# .note = a branch is literal chars (letters, digits, `-`, `_`, space), each optionally `?`,
#         and `(lit)` groups, optionally `?`. a required group joins its neighbors; an optional
#         part ends a run, since a match need not contain it
fast_set_needle() {
  local b="$1" run="" best="" c lit opt
  local re_group='^\(([A-Za-z0-9_ -]+)\)(\??)(.*)$'
  while [[ -n "$b" ]]; do
    c="${b:0:1}"
    if [[ "$c" == '(' ]]; then
      [[ "$b" =~ $re_group ]] || return 1
      lit="${BASH_REMATCH[1]}"
      opt="${BASH_REMATCH[2]}"
      b="${BASH_REMATCH[3]}"
      # a required group joins the run
      [[ -n "$opt" ]] || { run+="$lit"; continue; }
      # an optional group ends the run
      [[ ${#run} -gt ${#best} ]] && best="$run"
      run=""
      continue
    fi
    [[ "$c" == [A-Za-z0-9_\ -] ]] || return 1
    if [[ "${b:1:1}" == '?' ]]; then
      [[ ${#run} -gt ${#best} ]] && best="$run"
      run=""
      b="${b:2}"
      continue
    fi
    run+="$c"
    b="${b:1}"
  done
  [[ ${#run} -gt ${#best} ]] && best="$run"
  [[ -n "$best" ]] || return 1
  FAST_NEEDLE="$best"
}

# read both jsonc files with jq, as the stock hooks read them: sets FAST_TERMS_LINES
# .note = forks: runs only on a cache miss
fast_read_terms() {
  local out alt branch word lines="" blocklist_mark=off allowlist_mark=ok
  local -a branches
  if [[ -f "$FAST_BLOCKLIST_FILE" ]]; then
    # doubt until jq reads the file
    blocklist_mark=doubt
    # the stock blocklist hook's jq, lines 1 and 2: the whole-word and the segment alternation
    # .note = a `read` line leads the output: jq on an empty input (a file cut mid-write) exits 0
    #         and prints naught, which must read as doubt, never as a list with no terms. pipefail
    #         makes a failed sed doubt too
    if out=$(set -o pipefail; sed 's|^[[:space:]]*//.*$||' "$FAST_BLOCKLIST_FILE" \
      | jq -r '(.terms // []) as $t
               | "read",
                 ([([$t[] | select(.bound != "segment") | .term | strings] | join("|")),
                   ([$t[] | select(.bound == "segment") | .term | strings] | join("|")),
                   ($t[] | [((.term | strings) // ""),
                            (if .bound == "segment" then "segment" else "word" end),
                            ((.label | strings | select(length > 0)) // (.term | strings) // ""),
                            ((.why | strings) // ""),
                            (try ((.alt // []) | join(", ")) catch "")] | @tsv)]
                  | .[])' 2> /dev/null) && [[ "$out" == read || "$out" == read$'\n'* ]]; then
      blocklist_mark=ok
      out="${out#read}"
      out="${out#$'\n'}"
      local first="${out%%$'\n'*}" rest="${out#*$'\n'}"
      local second="${rest%%$'\n'*}"
      for alt in "$first" "$second"; do
        [[ -n "$alt" ]] || continue
        IFS='|' read -ra branches <<< "$alt|"
        for branch in "${branches[@]}"; do
          if ! fast_set_needle "$branch"; then blocklist_mark=doubt; break 2; fi
          lines+="n:$FAST_NEEDLE"$'\n'
        done
      done
    fi
  fi
  if [[ -f "$FAST_ALLOWLIST_FILE" ]]; then
    # doubt until jq reads the file
    allowlist_mark=doubt
    # the stock gerunds hook's read: every string, each trimmed by `read`, letters only
    if out=$(set -o pipefail; sed 's|^[[:space:]]*//.*$||' "$FAST_ALLOWLIST_FILE" | jq -r '.. | strings' 2> /dev/null); then
      allowlist_mark=ok
      while read -r word; do
        [[ "$word" =~ ^[a-zA-Z]+$ ]] || continue
        lines+="a:${word,,}"$'\n'
      done <<< "$out"
    fi
  fi
  [[ "$blocklist_mark" == doubt ]] && lines=""
  FAST_TERMS_LINES="b:$blocklist_mark"$'\n'"g:$allowlist_mark"$'\n'"$lines"
}

# the nearest .claude dir at or above $PWD, as get_claude_dir (_hardnudge.lib.sh) finds it:
# sets FAST_CLAUDE_DIR, nonzero when there is none
# .note = sets a var rather than prints it, so the caller pays no `$( )` fork; the walk stops
#         at "/", so "/.claude" is never consulted
fast_set_claude_dir() {
  local dir="$PWD"
  FAST_CLAUDE_DIR=""
  while [[ "$dir" != "/" ]]; do
    if [[ -d "$dir/.claude" ]]; then
      FAST_CLAUDE_DIR="$dir/.claude"
      return 0
    fi
    dir="${dir%/*}"
    [[ -z "$dir" ]] && dir="/"
  done
  return 1
}

# load the term cache, else read and write it: sets FAST_BLOCKLIST_MARK, FAST_ALLOWLIST_MARK,
# FAST_NEEDLES, FAST_ALLOWED
declare -a FAST_NEEDLES=()
declare -A FAST_ALLOWED=()
fast_load_terms() {
  local sig="v1|" f mark dir cache marker line
  local -a lines=()
  for f in "$FAST_BLOCKLIST_FILE" "$FAST_ALLOWLIST_FILE"; do
    mark=-
    [[ -f "$f" ]] && mark=+
    sig+="$f$mark|"
  done
  dir=""
  fast_set_claude_dir && dir="${FAST_CLAUDE_DIR%/.claude}/.agent/.cache/repo=ehmpathy/role=mechanic/skill=forbid-on-write"
  cache=""
  [[ -n "$dir" ]] && cache="$dir/terms.${FAST_HOOK_DIR//\//%}.cache"

  # a hit: the cache is newer than each extant jsonc, and names the same files
  local hit=0
  if [[ -n "$cache" && -f "$cache" ]]; then
    hit=1
    for f in "$FAST_BLOCKLIST_FILE" "$FAST_ALLOWLIST_FILE"; do
      [[ -f "$f" && ! "$cache" -nt "$f" ]] && hit=0
    done
    if [[ "$hit" == 1 ]]; then
      { mapfile -t lines < "$cache"; } 2> /dev/null || hit=0
      [[ "${lines[0]:-}" == "$sig" ]] || hit=0
    fi
  fi

  # a miss: read with jq, then write the cache through a marker made before the read, kept
  # only if neither jsonc changed since
  if [[ "$hit" == 0 ]]; then
    marker=""
    if [[ -n "$cache" ]] && mkdir -p "$dir" 2> /dev/null; then
      marker="$cache.marker.$BASHPID"
      : > "$marker" 2> /dev/null || marker=""
    fi
    fast_read_terms
    mapfile -t lines <<< "$sig"$'\n'"${FAST_TERMS_LINES%$'\n'}"
    if [[ -n "$marker" ]]; then
      local keep=1
      printf '%s\n' "${lines[@]}" > "$marker" 2> /dev/null || keep=0
      for f in "$FAST_BLOCKLIST_FILE" "$FAST_ALLOWLIST_FILE"; do
        [[ -f "$f" && "$f" -nt "$marker" ]] && keep=0
      done
      # keep the marker as the cache, or drop it
      if [[ "$keep" == 1 ]]; then
        mv -f "$marker" "$cache" 2> /dev/null || rm -f "$marker" 2> /dev/null || true
      fi
      [[ "$keep" == 1 ]] || rm -f "$marker" 2> /dev/null || true
    fi
  fi

  FAST_BLOCKLIST_MARK=doubt
  FAST_ALLOWLIST_MARK=doubt
  for line in "${lines[@]:1}"; do
    case "$line" in
      b:*) FAST_BLOCKLIST_MARK="${line#b:}" ;;
      g:*) FAST_ALLOWLIST_MARK="${line#g:}" ;;
      n:*) FAST_NEEDLES+=("${line#n:}") ;;
      a:*) FAST_ALLOWED["${line#a:}"]=1 ;;
    esac
  done
}

######################################################################
# the proofs
######################################################################

# no blocklist term can match the text
fast_is_blocklist_clear() {
  local text="$1" needle
  [[ "$FAST_BLOCKLIST_MARK" == off ]] && return 0
  [[ "$FAST_BLOCKLIST_MARK" == ok ]] || return 1
  # a char whose case lands in ascii: K Kelvin (e2 84 aa), long s (c5 bf), dotted I (c4 b0), dotless i (c4 b1)
  [[ "$text" != *$'\xe2\x84\xaa'* && "$text" != *$'\xc5\xbf'* && "$text" != *$'\xc4\xb0'* && "$text" != *$'\xc4\xb1'* ]] || return 1
  shopt -s nocasematch
  for needle in "${FAST_NEEDLES[@]}"; do
    if [[ "$text" == *"$needle"* ]]; then
      shopt -u nocasematch
      return 1
    fi
  done
  shopt -u nocasematch
  return 0
}

# no gerund the allowlist misses: each camel piece that ends in lowercase "ing" is allowed
# .note = the stock scan: sed splits lower→Upper, grep -o takes `\b[a-zA-Z]+ing\b`. ascii
#         non-letters part the words here; a non-ascii byte stays in its word, and makes doubt
fast_is_gerund_clear() {
  local text="$1" word piece
  [[ "$text" == *ing* ]] || return 0
  [[ "$FAST_ALLOWLIST_MARK" == ok ]] || return 1
  local -a words=()
  text="${text//[^A-Za-z$'\x80'-$'\xff']/ }"
  read -r -d '' -a words <<< "$text" || true
  local re_piece='^([A-Z]*[a-z]*)(.*)$'
  for word in "${words[@]}"; do
    [[ "$word" == *ing* ]] || continue
    [[ "$word" != *[$'\x80'-$'\xff']* ]] || return 1
    while [[ -n "$word" ]]; do
      [[ "$word" =~ $re_piece ]] || return 1
      piece="${BASH_REMATCH[1]}"
      word="${BASH_REMATCH[2]}"
      [[ -n "$piece" ]] || return 1
      [[ "$piece" == *ing ]] || continue
      [[ -n "${FAST_ALLOWED[${piece,,}]+x}" ]] || return 1
    done
  done
  return 0
}

# is this write proven clean of all three absorbed checks?
fast_is_write_clean() {
  [[ -n "$FAST_STDIN" ]] || return 1
  # .note = `type -P` is a builtin PATH search: with no jq, each absorbed check refuses on its
  #         own, so the chain shows those refusals, as check-permissions does
  type -P jq > /dev/null || return 1
  fast_parse_payload "$FAST_STDIN" || return 1
  [[ "$FAST_TOOL" == Write || "$FAST_TOOL" == Edit ]] || return 1
  # forbid-tmp-writes
  [[ "$FAST_PATH" != /tmp && "$FAST_PATH" != /tmp/* ]] || return 1
  # the two term scans exit 0 on an absent or empty text
  [[ "$FAST_TEXT_KIND" == string ]] || return 0
  fast_decode "$FAST_TEXT_RAW" || return 1
  local text="$FAST_DECODED"
  while [[ "$text" == *$'\n' ]]; do text="${text%$'\n'}"; done
  [[ -n "$text" ]] || return 0
  # forbid-terms.gerunds and forbid-terms.blocklist
  fast_load_terms
  fast_is_gerund_clear "$text" || return 1
  fast_is_blocklist_clear "$text" || return 1
  return 0
}

if fast_is_write_clean; then
  exit 0
fi

######################################################################
# the doubt path: the three checks, in the order the manifest ran them before the merge
######################################################################

# restore the caller's LC_ALL, or its absence
[[ -n "$FAST_LC_SET" ]] && LC_ALL="$FAST_LC"
[[ -n "$FAST_LC_SET" ]] || unset LC_ALL

# shellcheck source=_absorbed.chain.lib.sh
source "$FAST_HOOK_DIR/_absorbed.chain.lib.sh" 2> /dev/null || {
  FAST_LOAD_CRASH="💥 MalfunctionError: forbid-on-write could not load $FAST_HOOK_DIR/_absorbed.chain.lib.sh; the write stays blocked — reinstall the mechanic role"
  printf '%s\n' "$FAST_LOAD_CRASH"
  printf '%s\n' "$FAST_LOAD_CRASH" >&2
  exit 2
}
ABSORBED_CHAIN_HOOKS=(
  "$FAST_HOOK_DIR/pretooluse.forbid-terms.gerunds.sh"
  "$FAST_HOOK_DIR/pretooluse.forbid-terms.blocklist.sh"
  "$FAST_HOOK_DIR/pretooluse.forbid-tmp-writes.sh"
)
ABSORBED_CHAIN_SELF=""
ABSORBED_CHAIN_STDIN="$FAST_STDIN_RAW"
ABSORBED_CHAIN_LABEL=forbid-on-write
# the chain stops itself before the harness kill (30s, getMechanicRole.ts): a killed hook reads
# as a permit, so no check begins past 20s, and each is stopped at 27s, so the merge and exit
# end inside the window
ABSORBED_CHAIN_STARTED_AT="$FAST_HOOK_STARTED_AT"
ABSORBED_CHAIN_DEADLINE=20
ABSORBED_CHAIN_END_BY=27
run_absorbed_chain
