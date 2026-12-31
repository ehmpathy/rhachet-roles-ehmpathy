#!/usr/bin/env bash
######################################################################
# .what = probe how a plain (non-enrolled) claude session treats the
#         split-layout `settings.local.json -> settings.of.repo.json` link
#
# .why  = two facts decide whether that link is a sound way to give a
#         plain session the repo's settings, and neither can be read off
#         claude's compiled binary:
#           - plain-session: does claude load project settings through a
#             linked `.claude` dir and a linked `settings.local.json`?
#           - grant: does an "always allow" grant write through the link,
#             or replace it with a real file?
#         this probe observes each in a hermetic temp repo that mirrors
#         the split layout, so the answer is measured, never reasoned
#
# usage:
#   rhx probe.claude.settings-link --what plain-session   # link vs no-link control
#   rhx probe.claude.settings-link --what grant           # drive one always-allow grant
#   rhx probe.claude.settings-link --what grant-nolink    # the same grant, no link (control)
#
# guarantee:
#   - runs the bare claude binary (never the `rhx enroll` wrapper), with
#     $CLAUDE_CONFIG_DIR unset, so it behaves as a plain session
#   - builds each fixture under <repo>/.temp/probe.claude.settings-link/,
#     one fresh dir per run
#   - writes a transcript per run beside its fixture, as evidence
#   - a run that fails, or a step that fails, is a malfunction: it never
#     yields a verdict
#   - spends paid claude calls, one short prompt each: plain-session runs two
#     (the link run and the control); grant and grant-nolink run one
#   - exit 0 = observed, 1 = malfunction, 2 = bad input
#
# requires:
#   - a run from inside a git repo (the fixtures land in its .temp/)
#   - a claude binary on PATH
#   - for grant and grant-nolink: node, and node-pty in this repo's deps
######################################################################

set -Eeuo pipefail

# .what = the absolute dir that holds this skill, so its peer driver resolves from any cwd
as_skill_dir() {
  cd "$(dirname "${BASH_SOURCE[0]}")" && pwd
}

SKILL_DIR="$(as_skill_dir)"

# .what = print text to stdout and stderr both
# .note = named arg: text=. two plain writes, not `tee /dev/stderr`: a parent that hands a
#         socket for stderr leaves /dev/stderr unopenable, and a failed write must never skip
#         the exit that follows every call
print_to_both() {
  local text=""
  local "$@"
  printf '%s\n' "$text" || true
  printf '%s\n' "$text" >&2 || true
  return 0
}

# .what = a coconut hint block: the way forward, apart from the error above it
# .note = named args: hint= (what you can do, in words), cmd= (an optional paved command);
#         sets the global HINT_BLOCK. with no cmd, the hint is the one leaf
as_coconut_hint() {
  local hint="" cmd=""
  local "$@"
  HINT_BLOCK=$'\n'"🥥 did you know?"
  if [[ -z "$cmd" ]]; then
    HINT_BLOCK+=$'\n'"   └─ $hint"
    return 0
  fi
  HINT_BLOCK+=$'\n'"   ├─ $hint"$'\n'"   └─ $cmd"
  return 0
}

# .what = evidence lines as a treestruct branch under a label
# .note = named args: label=, lines= (newline-joined); sets the global EVIDENCE_BLOCK.
#         blank lines are dropped, so an empty transcript draws no empty branch
as_evidence_block() {
  local label="" lines=""
  local "$@"
  local -a rows=()
  mapfile -t rows < <(grep -v '^[[:space:]]*$' <<< "$lines" || true)
  EVIDENCE_BLOCK="   └─ $label"
  local index last=$(( ${#rows[@]} - 1 ))
  for index in "${!rows[@]}"; do
    local glyph="├─"
    [[ "$index" -eq "$last" ]] && glyph="└─"
    EVIDENCE_BLOCK+=$'\n'"      $glyph ${rows[$index]}"
  done
  return 0
}

# .what = a path as the human reads it: relative to the repo root
# .note = named arg: path=. reads the global REPO_ROOT
as_repo_rel_path() {
  local path=""
  local "$@"
  echo "${path#"$REPO_ROOT/"}"
}

# .what = the last five lines a run wrote, as evidence for a failed run
# .note = named arg: transcript=
as_run_tail() {
  local transcript=""
  local "$@"
  tail -n 5 "$transcript" 2>/dev/null || true
}

# .what = the drive steps a run reached, and the first it stopped at, in words
# .note = named arg: file= (the driver's `<transcript>.steps.json`: flat `"step": bool` pairs,
#         in drive order). an absent file says so
as_drive_steps() {
  local file=""
  local "$@"
  if [[ ! -f "$file" ]]; then
    echo "steps: no steps file"
    return 0
  fi
  local -a reached=()
  local stopped="" pair key
  while IFS= read -r pair; do
    key="${pair%%:*}"
    key="${key//\"/}"
    [[ "$pair" == *true ]] && reached+=("$key") && continue
    [[ -z "$stopped" ]] && stopped="$key"
  done < <(grep -oE '"[a-z]+"[[:space:]]*:[[:space:]]*(true|false)' "$file" || true)
  local joined
  joined="$(printf '%s, ' "${reached[@]}")"
  joined="${joined%, }"
  echo "steps reached: ${joined:-none}"
  echo "stopped at: ${stopped:-none}"
}

# .what = evidence for a drive that stopped short: the run tail, then the steps it reached
# .note = named arg: transcript=. the driver writes `<transcript>.steps.json` beside it
as_drive_evidence() {
  local transcript=""
  local "$@"
  as_run_tail transcript="$transcript"
  as_drive_steps file="$transcript.steps.json"
}

# .what = name a malfunction on both streams, then exit 1
# .note = named args: what= (the fault), hint= + cmd= (the way forward), detail= (optional evidence)
print_malfunction() {
  local what="" hint="" cmd="" detail=""
  local "$@"
  # a blank line opens the render, as on the peer permission surfaces
  local text=$'\n'"💥 MalfunctionError: $what"
  if [[ -n "$detail" ]]; then
    as_evidence_block label="evidence" lines="$detail"
    text+=$'\n'"$EVIDENCE_BLOCK"
  fi
  as_coconut_hint hint="$hint" cmd="$cmd"
  print_to_both text="$text"$'\n'"$HINT_BLOCK"
  exit 1
}

# .what = name a bad input on both streams, then exit 2
# .note = named args: what= (the fault), hint= + cmd= (the way forward)
print_constraint() {
  local what="" hint="" cmd=""
  local "$@"
  as_coconut_hint hint="$hint" cmd="$cmd"
  print_to_both text=$'\n'"✋ ConstraintError: $what"$'\n'"$HINT_BLOCK"
  exit 2
}

# any step this file does not check by hand still fails loud, never into a verdict
# .note = PROBE_STEP names the step in words; each phase below sets it before it acts
PROBE_STEP="parse the args"
trap 'print_malfunction what="a probe step failed: $PROBE_STEP" hint="read what the run left behind, under .temp/probe.claude.settings-link/"' ERR

print_usage() {
  echo "🐢 heres the wave..."
  echo ""
  echo "🐚 probe.claude.settings-link --help"
  echo "   ├─ what: probe how a plain claude session treats the split-layout settings.local.json link: whether it loads, and what a grant does to it"
  echo "   ├─ usage"
  echo "   │  ├─ rhx probe.claude.settings-link --what plain-session"
  echo "   │  ├─ rhx probe.claude.settings-link --what grant"
  echo "   │  └─ rhx probe.claude.settings-link --what grant-nolink"
  echo "   ├─ modes"
  echo "   │  ├─ --what plain-session   a session with the link, then one without as the control"
  echo "   │  ├─ --what grant           drive one always-allow grant through the link"
  echo "   │  └─ --what grant-nolink    the same grant with no link, as the control"
  echo "   ├─ cost, in paid claude calls"
  echo "   │  ├─ plain-session = 2, the link run and the control"
  echo "   │  └─ grant, grant-nolink = 1 each"
  echo "   └─ exit codes"
  echo "      ├─ 0 = observed"
  echo "      ├─ 1 = malfunction"
  echo "      └─ 2 = bad input"
}

# .what = refuse a flag that arrived with no value after it
# .note = named args: flag= (the flag), left= (the count of args from the flag on)
assert_flag_value() {
  local flag="" left=""
  local "$@"
  [[ "$left" -ge 2 ]] && return 0
  print_constraint what="$flag needs a value" hint="see every flag" cmd="rhx probe.claude.settings-link --help"
}

# parse args
WHAT=""
while [[ $# -gt 0 ]]; do
  case $1 in
    # rhachet passes these - ignore them
    --skill|--repo|--role)
      assert_flag_value flag="$1" left="$#"
      shift 2
      ;;
    --what)
      assert_flag_value flag="$1" left="$#"
      WHAT="$2"
      shift 2
      ;;
    --help|-h)
      print_usage
      exit 0
      ;;
    *)
      print_constraint what="unknown option: $1" hint="see every flag" cmd="rhx probe.claude.settings-link --help"
      ;;
  esac
done

# validate --what
if [[ "$WHAT" != "plain-session" && "$WHAT" != "grant" && "$WHAT" != "grant-nolink" ]]; then
  print_constraint what="--what must be plain-session, grant, or grant-nolink" \
    hint="probe whether a plain session loads the repo settings" \
    cmd="rhx probe.claude.settings-link --what plain-session"
fi

# the fixtures live in this repo's .temp/; outside a repo they would land under /
PROBE_STEP="name the repo root"
GIT_OUT="$(git rev-parse --show-toplevel 2>&1)" || GIT_EXIT=$?
if [[ "${GIT_EXIT:-0}" -ne 0 && "$GIT_OUT" == *"not a git repository"* ]]; then
  print_constraint what="not inside a git repo" \
    hint="run it from inside the repo, where its fixtures land in .temp/" \
    cmd="rhx probe.claude.settings-link --what $WHAT"
fi
[[ "${GIT_EXIT:-0}" -eq 0 ]] ||
  print_malfunction what="git could not name the repo root: $GIT_OUT" \
    hint="check that git runs in this dir, then rerun" \
    cmd="rhx probe.claude.settings-link --what $WHAT"
REPO_ROOT="$GIT_OUT"

# locate the bare binary; a shell-function wrapper never reaches a child process
CLAUDE_BIN="$(type -P claude || true)"
[[ -n "$CLAUDE_BIN" ]] ||
  print_malfunction what="no claude binary on PATH" \
    hint="install claude code, then rerun" \
    cmd="rhx probe.claude.settings-link --what $WHAT"

# .what = the evidence dir name for this run: utc stamp (e.g. 20261128T153012Z), mode, pid
# .note = named arg: what=. stamp plus pid keeps two runs apart, even in the same second
as_probe_run_name() {
  local what=""
  local "$@"
  echo "$(date -u +%Y%m%dT%H%M%SZ).$what.$$"
}

# one fresh evidence dir per run, never a dir reused; a failed create names its real cause
PROBE_STEP="create the evidence dir"
PROBE_ROOT="$REPO_ROOT/.temp/probe.claude.settings-link/$(as_probe_run_name what="$WHAT")"
mkdir -p "$(dirname "$PROBE_ROOT")"
MKDIR_CAUSE="$(mkdir "$PROBE_ROOT" 2>&1)" ||
  print_malfunction what="could not create the evidence dir at $(as_repo_rel_path path="$PROBE_ROOT")" \
    hint="check that .temp/ is writable, then rerun" \
    cmd="rhx probe.claude.settings-link --what $WHAT" \
    detail="$MKDIR_CAUSE"

# .what = build one fixture repo in the split layout
# .note = named args: dir=, with_link= (true|false). `.claude` links to a brain dir, as
#         rhachet lays it out; the repo settings carry marker hooks; the link is optional,
#         for the control
gen_fixture() {
  local dir="" with_link=""
  local "$@"
  PROBE_STEP="build the $(basename "$dir") fixture"
  mkdir -p "$dir/.brain/.claude"
  git -C "$dir" init -q
  cat > "$dir/.brain/.claude/settings.of.repo.json" <<'JSON'
{
  "hooks": {
    "SessionStart": [
      { "matcher": "*", "hooks": [ { "type": "command", "command": "touch .probe.marker.sessionstart" } ] }
    ],
    "UserPromptSubmit": [
      { "matcher": "*", "hooks": [ { "type": "command", "command": "touch .probe.marker.userpromptsubmit" } ] }
    ]
  },
  "permissions": { "allow": [], "deny": [], "ask": [] }
}
JSON
  echo '{}' > "$dir/.brain/.claude/settings.of.grove.json"
  ln -s settings.of.grove.json "$dir/.brain/.claude/settings.json"
  if [[ "$with_link" == true ]]; then
    ln -s settings.of.repo.json "$dir/.brain/.claude/settings.local.json"
  fi
  ln -s .brain/.claude "$dir/.claude"
}

# .what = whether a marker file exists, as fired|absent
# .note = named arg: file=
as_marker_state() {
  local file=""
  local "$@"
  if [[ -e "$file" ]]; then
    echo "fired"
    return 0
  fi
  echo "absent"
}

# .what = what sits at a path: a link (and its target), a real file, or none
# .note = named arg: path=
as_local_state() {
  local path=""
  local "$@"
  if [[ -L "$path" ]]; then
    echo "link -> $(readlink "$path")"
    return 0
  fi
  if [[ -f "$path" ]]; then
    echo "real file"
    return 0
  fi
  echo "absent"
}

# .what = what kind of entry sits at a path, as link|file|absent — the discriminant verdicts read
# .note = named arg: path=. `as_local_state` renders the same path for a human; this one
#         never changes with that render
as_local_kind() {
  local path=""
  local "$@"
  if [[ -L "$path" ]]; then
    echo "link"
    return 0
  fi
  if [[ -f "$path" ]]; then
    echo "file"
    return 0
  fi
  echo "absent"
}

# .what = whether a file holds a literal text, as yes|no; an absent file holds none
# .note = named args: file=, text=
as_file_holds() {
  local file="" text=""
  local "$@"
  if [[ -e "$file" ]] && grep -qF -- "$text" "$file"; then
    echo "yes"
    return 0
  fi
  echo "no"
}

# .what = whether claude named a refused save in the session, as yes|no
# .note = named arg: transcript=. the tui draws spaces as cursor moves, so the match runs
#         on whitespace-squashed text, held in a var (no pipe to cut short)
as_save_refused() {
  local transcript=""
  local "$@"
  local squashed
  squashed="$(tr -d '[:space:]' < "$transcript")"
  if [[ "$squashed" == *"Couldn'tsavethischange"* ]]; then
    echo "yes"
    return 0
  fi
  echo "no"
}

# .what = one run's two hook markers folded into one state: fired (both), absent (neither),
#         or split (one only)
# .note = named args: start=, prompt= (fired|absent)
as_hook_pair_state() {
  local start="" prompt=""
  local "$@"
  if [[ "$start" == "$prompt" ]]; then
    echo "$start"
    return 0
  fi
  echo "split"
}

# .what = the plain-session verdict, from both hooks of each run
# .note = named args: link=, nolink= (fired|absent|split). a verdict holds only when both
#         hooks of a run agree, so it never contradicts the hook lines rendered above it
as_plain_session_verdict() {
  local link="" nolink=""
  local "$@"
  case "$link:$nolink" in
    fired:absent) echo "a plain session loads repo settings through the link" ;;
    absent:absent) echo "a plain session does not load repo settings through the link" ;;
    *split*) echo "inconclusive, since one hook fired and the other did not; see evidence" ;;
    absent:fired) echo "inconclusive, since the control fired while the link run did not; see evidence" ;;
    *) echo "inconclusive, since the control fired too; see evidence" ;;
  esac
}

# .what = the grant verdict, from what the session left behind
# .note = named args: what=, local_holds=, local_kind= (link|file|absent), save_refused=.
#         first match wins
as_grant_verdict() {
  local what="" local_holds="" local_kind="" save_refused=""
  local "$@"

  # the no-link control: claude refused the save, or saved it to a real file
  if [[ "$what" == grant-nolink && "$save_refused" == yes ]]; then
    echo "even with no link, claude refuses the save, so the linked .claude dir is the cause"
    return 0
  fi
  if [[ "$what" == grant-nolink && "$local_holds" == yes ]]; then
    echo "with no link, the grant saves to a real settings.local.json"
    return 0
  fi

  # the link run: the grant went through the link, over it, or nowhere
  if [[ "$local_holds" == yes && "$local_kind" == link ]]; then
    echo "the grant writes through the link, into settings.of.repo.json"
    return 0
  fi
  if [[ "$local_holds" == yes && "$local_kind" == file ]]; then
    echo "the grant replaces the link with a real file"
    return 0
  fi
  if [[ "$save_refused" == yes && "$local_kind" == link ]]; then
    echo "claude refuses to save the grant through the link; the link stays, the grant is session-only"
    return 0
  fi
  echo "inconclusive, since no grant landed; see transcript"
}

# .what = run claude once in a fixture, and fail loud if the run itself failed
# .note = named args: dir=, transcript=, label=. a failed run observed naught, so it
#         must never feed a verdict
run_plain_session() {
  local dir="" transcript="" label=""
  local "$@"
  local run_exit=0
  (
    # errexit is off inside an || operand, so a failed cd must exit by hand
    cd "$dir" || exit 1
    env -u CLAUDE_CONFIG_DIR "$CLAUDE_BIN" -p "reply with the single word ok" --max-turns 1
  ) > "$transcript" 2>&1 || run_exit=$?
  [[ "$run_exit" -eq 0 ]] && return 0
  print_malfunction what="claude exited $run_exit on the $label run; the probe observed naught" \
    hint="read the full run transcript at $(as_repo_rel_path path="$transcript")" \
    cmd="rhx probe.claude.settings-link --what $WHAT" \
    detail="$(as_run_tail transcript="$transcript")"
}

if [[ "$WHAT" == "plain-session" ]]; then
  # run once with the link, once without, each in a fresh fixture
  gen_fixture dir="$PROBE_ROOT/link" with_link=true
  gen_fixture dir="$PROBE_ROOT/nolink" with_link=false
  run_plain_session dir="$PROBE_ROOT/link" transcript="$PROBE_ROOT/link.transcript.txt" label="link"
  run_plain_session dir="$PROBE_ROOT/nolink" transcript="$PROBE_ROOT/nolink.transcript.txt" label="no-link"

  # read what each run left behind
  PROBE_STEP="read what each run left behind"
  LINK_START="$(as_marker_state file="$PROBE_ROOT/link/.probe.marker.sessionstart")"
  LINK_PROMPT="$(as_marker_state file="$PROBE_ROOT/link/.probe.marker.userpromptsubmit")"
  NOLINK_START="$(as_marker_state file="$PROBE_ROOT/nolink/.probe.marker.sessionstart")"
  NOLINK_PROMPT="$(as_marker_state file="$PROBE_ROOT/nolink/.probe.marker.userpromptsubmit")"
  LINK_HOOKS="$(as_hook_pair_state start="$LINK_START" prompt="$LINK_PROMPT")"
  NOLINK_HOOKS="$(as_hook_pair_state start="$NOLINK_START" prompt="$NOLINK_PROMPT")"
  VERDICT="$(as_plain_session_verdict link="$LINK_HOOKS" nolink="$NOLINK_HOOKS")"

  echo "🐢 heres the wave..."
  echo ""
  echo "🐚 probe.claude.settings-link --what plain-session"
  echo "   ├─ binary: $CLAUDE_BIN"
  echo "   ├─ with link"
  echo "   │  ├─ SessionStart hook: $LINK_START"
  echo "   │  └─ UserPromptSubmit hook: $LINK_PROMPT"
  echo "   ├─ without link (control)"
  echo "   │  ├─ SessionStart hook: $NOLINK_START"
  echo "   │  └─ UserPromptSubmit hook: $NOLINK_PROMPT"
  echo "   ├─ evidence: $(as_repo_rel_path path="$PROBE_ROOT")"
  echo "   └─ verdict: $VERDICT"
  exit 0
fi

# grant: drive one interactive session through a real pty
# .note = grant-nolink is the control: same fixture, no settings.local.json link
DIR="$PROBE_ROOT/link"
WITH_LINK=true
if [[ "$WHAT" == "grant-nolink" ]]; then
  DIR="$PROBE_ROOT/nolink"
  WITH_LINK=false
fi
gen_fixture dir="$DIR" with_link="$WITH_LINK"
LOCAL_BEFORE="$(as_local_state path="$DIR/.claude/settings.local.json")"

# the driver exits 0 only once it picked the always-allow option; all else observed naught
TRANSCRIPT="$PROBE_ROOT/grant.transcript.txt"
PROBE_STEP="drive the grant session"
DRIVE_EXIT=0
CLAUDE_BIN="$CLAUDE_BIN" node "$SKILL_DIR/probe.claude.settings-link.grant.js" "$DIR" "$TRANSCRIPT" ||
  DRIVE_EXIT=$?
[[ -f "$TRANSCRIPT" ]] ||
  print_malfunction what="the pty driver wrote no transcript (exit $DRIVE_EXIT)" \
    hint="check that node-pty sits in this repo's deps and node can load it, then rerun" \
    cmd="rhx probe.claude.settings-link --what $WHAT"
[[ "$DRIVE_EXIT" -eq 0 ]] ||
  print_malfunction what="the pty driver exited $DRIVE_EXIT before it picked always-allow; the probe observed naught" \
    hint="read the drive transcript at $(as_repo_rel_path path="$TRANSCRIPT")" \
    cmd="rhx probe.claude.settings-link --what $WHAT" \
    detail="$(as_drive_evidence transcript="$TRANSCRIPT")"

# read what the session left behind
PROBE_STEP="read what the session left behind"
# .note = match the permission rule itself; a bare 'touch' would also match the marker hooks
GRANT_RULE='Bash(touch'
LOCAL_AFTER="$(as_local_state path="$DIR/.claude/settings.local.json")"
LOCAL_KIND_AFTER="$(as_local_kind path="$DIR/.claude/settings.local.json")"
REPO_HOLDS_GRANT="$(as_file_holds file="$DIR/.brain/.claude/settings.of.repo.json" text="$GRANT_RULE")"
LOCAL_HOLDS_GRANT="$(as_file_holds file="$DIR/.claude/settings.local.json" text="$GRANT_RULE")"
SAVE_REFUSED="$(as_save_refused transcript="$TRANSCRIPT")"
VERDICT="$(as_grant_verdict what="$WHAT" local_holds="$LOCAL_HOLDS_GRANT" local_kind="$LOCAL_KIND_AFTER" save_refused="$SAVE_REFUSED")"

echo "🐢 heres the wave..."
echo ""
echo "🐚 probe.claude.settings-link --what $WHAT"
echo "   ├─ binary: $CLAUDE_BIN"
echo "   ├─ settings.local.json before: $LOCAL_BEFORE"
echo "   ├─ settings.local.json after: $LOCAL_AFTER"
echo "   ├─ grant in settings.of.repo.json: $REPO_HOLDS_GRANT"
echo "   ├─ grant in settings.local.json: $LOCAL_HOLDS_GRANT"
echo "   ├─ save refused by claude: $SAVE_REFUSED"
echo "   ├─ evidence: $(as_repo_rel_path path="$PROBE_ROOT")"
echo "   └─ verdict: $VERDICT"
exit 0
