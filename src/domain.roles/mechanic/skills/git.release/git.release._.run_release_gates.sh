#!/usr/bin/env bash
######################################################################
# .what = discover and run the release gates any linked role registered
#
# .why  = mechanic owns the release but must not know its consumers. a role
#         ships an executable at
#           .agent/repo=<repo>/role=<role>/skills/gates/git.release/<slug>.sh
#         and git.release asks it: may this release ship?
#
# .note = the path sits under skills/ because rhachet links a role's briefs,
#         skills, and inits only, so a peer gates/ dir never reaches a tree
#         (1.vision F01)
# .note = scope is every role linked into the tree, never only the roles the
#         caller enrolled: a release is the tree's act
#
# the contract a gate meets:
#   bash <gate> --into main|prod --from <branch> --mode plan|apply   (cwd = repo root)
#   exit 0 = pass · exit 2 = refusal, stdout names what blocks and the fix
#   any other exit, a crash, or no answer inside the bound = malfunction
#   a gate is read only: it checks, it never drains, sends, or edits
#
# usage (sourced; call in the current shell, never in $(...)):
#   run_release_gates into=prod from=feat/x mode=apply
#   → sets RELEASE_GATE_COUNT, RELEASE_GATE_WORST (0 pass | 2 refusal | 1 malfunction),
#     and the parallel arrays RELEASE_GATE_LABELS, _SLUGS, _VERDICTS, _DETAILS
######################################################################

RELEASE_GATE_SKILL_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$RELEASE_GATE_SKILL_DIR/../git.repo.test/git.repo.test.operations.sh"

# .what = seconds a gate gets to answer
# .note = RELEASE_GATE_BOUND_SECONDS narrows it for a test; the default is the contract
RELEASE_GATE_BOUND="${RELEASE_GATE_BOUND_SECONDS:-10}"
# the override narrows only: a value that is not a whole number from 1 to 10 keeps the contract
if ! [[ "$RELEASE_GATE_BOUND" =~ ^[0-9]+$ ]] || [[ "$RELEASE_GATE_BOUND" -lt 1 || "$RELEASE_GATE_BOUND" -gt 10 ]]; then
  RELEASE_GATE_BOUND=10
fi

RELEASE_GATE_COUNT=0
RELEASE_GATE_WORST=0
RELEASE_GATE_LABELS=()
RELEASE_GATE_SLUGS=()
RELEASE_GATE_VERDICTS=()
RELEASE_GATE_DETAILS=()

######################################################################
# .what = every gate path in the tree, in path order
# .why  = one order, so every call shows the same refusals the same way
######################################################################
_get_all_release_gate_paths() {
  local root="${1#root=}"
  local found=()
  local path

  # give nullglob back as the caller had it, never as the shell default
  local nullglob_was_set="false"
  if shopt -q nullglob; then nullglob_was_set="true"; fi

  # a glob hides a search fault as "no match", so probe the root first: an
  # unreadable .agent must halt the release, never read as "no gates"
  if [[ -d "$root/.agent" && ( ! -r "$root/.agent" || ! -x "$root/.agent" ) ]]; then
    echo "the gate root $root/.agent cannot be read" >&2
    return 1
  fi
  shopt -s nullglob

  # the same probe at each step down to the gate dir: an unreadable role, skills,
  # or gates dir drops its gates from the glob, and a gate that is absent for
  # that reason must halt the release rather than read as "no gate"
  local step
  for step in "$root"/.agent/repo=* "$root"/.agent/repo=*/role=* "$root"/.agent/repo=*/role=*/skills "$root"/.agent/repo=*/role=*/skills/gates "$root"/.agent/repo=*/role=*/skills/gates/git.release; do
    if [[ -d "$step" && ( ! -r "$step" || ! -x "$step" ) ]]; then
      if [[ "$nullglob_was_set" == "false" ]]; then shopt -u nullglob; fi
      echo "the gate dir $step cannot be read" >&2
      return 1
    fi
  done
  for path in "$root"/.agent/repo=*/role=*/skills/gates/git.release/*.sh; do
    # a file that starts with _ is a helper a gate sources, never a gate
    [[ "$(basename "$path")" == _* ]] && continue
    found+=("$path")
  done
  if [[ "$nullglob_was_set" == "false" ]]; then shopt -u nullglob; fi

  [[ ${#found[@]} -eq 0 ]] && return 0
  printf '%s\n' "${found[@]}" | LC_ALL=C sort
}

######################################################################
# .what = the label of a gate: <repo>/<role> <slug>
# .why  = a refusal must name which role's gate said it, so the fix is routed
#         to the owner of that gate
######################################################################
_as_release_gate_label() {
  local path="${1#path=}"
  local repo role slug rest
  rest="${path#*/.agent/repo=}"
  repo="${rest%%/*}"
  rest="${rest#*/role=}"
  role="${rest%%/*}"
  slug=$(basename "$path" .sh)
  echo "$repo/$role $slug"
}

######################################################################
# .what = the abort path: stop the gate in flight, remove its temp files, exit
# .why  = run_bounded asks its caller to forward an abort (see
#         git.repo.test.operations.sh), else the gate outlives its release
######################################################################
RELEASE_GATE_TEMP_FILES=()
_stop_release_gates_on_abort() {
  local code="${1#code=}"
  stop_bounded_run
  [[ ${#RELEASE_GATE_TEMP_FILES[@]} -gt 0 ]] && rm -f "${RELEASE_GATE_TEMP_FILES[@]}"
  exit "$code"
}

######################################################################
# .what = run one gate from the repo root, inside the bound; keep its answer
# .why  = the raw i/o of one gate (temp files, the bound, the cd) sits in one
#         leaf, so the loop reads as narrative and a gate can run alone
# usage: _run_one_release_gate root=<dir> gate=<path> into=<x> from=<x> mode=<x>
#        → sets RELEASE_GATE_ONE_RC, _STDOUT, _STDERR, _OUTCOME
######################################################################
RELEASE_GATE_ONE_RC=0
RELEASE_GATE_ONE_STDOUT=""
RELEASE_GATE_ONE_STDERR=""
RELEASE_GATE_ONE_OUTCOME=""
_run_one_release_gate() {
  local root="" gate="" into="" from="" mode=""
  local arg
  for arg in "$@"; do
    case "$arg" in
      root=*) root="${arg#root=}" ;;
      gate=*) gate="${arg#gate=}" ;;
      into=*) into="${arg#into=}" ;;
      from=*) from="${arg#from=}" ;;
      mode=*) mode="${arg#mode=}" ;;
    esac
  done

  local out_file err_file rc=0
  out_file=$(mktemp) || _halt_release_gates_malfunction cause="mktemp could not make a temp file"
  err_file=$(mktemp) || {
    rm -f "$out_file"
    _halt_release_gates_malfunction cause="mktemp could not make a temp file"
  }
  RELEASE_GATE_TEMP_FILES=("$out_file" "$err_file")

  # run the gate with the repo root as its cwd, apart from the caller's cwd
  # the env carries the same data as the argv, plus the contract version, so a gate
  # that needs a newer contract can refuse, and the argv can stay stable
  RELEASE_GATE_CONTRACT=1 RELEASE_GATE_INTO="$into" RELEASE_GATE_FROM="$from" RELEASE_GATE_MODE="$mode" \
    run_bounded --stdout "$out_file" --stderr "$err_file" "$RELEASE_GATE_BOUND" \
    bash -c 'cd "$1" && shift && exec bash "$@"' _ "$root" \
    "$gate" --into "$into" --from "$from" --mode "$mode" || rc=$?

  RELEASE_GATE_ONE_RC="$rc"
  RELEASE_GATE_ONE_OUTCOME="$BOUND_OUTCOME"
  RELEASE_GATE_ONE_STDOUT=$(<"$out_file")
  RELEASE_GATE_ONE_STDERR=$(<"$err_file")
  rm -f "$out_file" "$err_file"
  RELEASE_GATE_TEMP_FILES=()
}

######################################################################
# .what = end the release with a qualified malfunction: the gates could not run
# .why  = a fault before any gate answers must name itself, never leak a raw exit
# usage: _halt_release_gates_malfunction cause="<why>"
######################################################################
_halt_release_gates_malfunction() {
  local cause="${1#cause=}"
  emit_both "$(
    print_turtle_header "bummer dude..."
    print_tree_start "git.release"
    print_tree_malfunction "the release gates could not run: $cause"
    print_coconut_hint \
      "fix the cause, then run the release again. no release use was spent" \
      "rhx git.release --mode plan"
  )"
  exit 1
}

######################################################################
# .what = the verdict of one gate answer: pass | refused | malfunction
# .why  = an exit 2 is a refusal; a fired or broken bound, or any other exit, is
#         a malfunction. a gate that cannot answer never reads as a pass
# usage: _as_release_gate_verdict outcome=<bound outcome> rc=<exit code>
######################################################################
_as_release_gate_verdict() {
  local outcome="" rc="" empty_stdout="false"
  local arg
  for arg in "$@"; do
    case "$arg" in
      outcome=*) outcome="${arg#outcome=}" ;;
      rc=*) rc="${arg#rc=}" ;;
      empty_stdout=*) empty_stdout="${arg#empty_stdout=}" ;;
    esac
  done
  if [[ "$outcome" == "fired" || "$outcome" == "broken" ]]; then
    echo "malfunction"
    return 0
  fi
  if [[ "$rc" -eq 0 ]]; then
    echo "pass"
    return 0
  fi
  if [[ "$rc" -eq 2 && "$empty_stdout" != "true" ]]; then
    echo "refused"
    return 0
  fi
  # a refusal with no stdout breaks the contract (it must name what blocks and the fix)
  echo "malfunction"
}

######################################################################
# .what = the one-line detail of a gate answer, beside its verdict
# .why  = a malfunction names its cause (the bound, or the exit code) so the
#         fix is routed; a pass has no detail
# usage: _as_release_gate_detail outcome=<bound outcome> rc=<exit code>
######################################################################
_as_release_gate_detail() {
  local outcome="" rc="" empty_stdout="false"
  local arg
  for arg in "$@"; do
    case "$arg" in
      outcome=*) outcome="${arg#outcome=}" ;;
      rc=*) rc="${arg#rc=}" ;;
      empty_stdout=*) empty_stdout="${arg#empty_stdout=}" ;;
    esac
  done
  if [[ "$outcome" == "fired" ]]; then
    echo "no answer in ${RELEASE_GATE_BOUND}s"
    return 0
  fi
  if [[ "$outcome" == "broken" ]]; then
    echo "the bound could not run the gate"
    return 0
  fi
  [[ "$rc" -eq 0 ]] && return 0
  if [[ "$rc" -eq 2 && "$empty_stdout" == "true" ]]; then
    echo "exit 2 with no reason: a refusal must name what blocks and the fix"
    return 0
  fi
  echo "exit $rc"
}

######################################################################
# .what = the text a gate answer quotes: stdout for a refusal, both streams for a malfunction
# .why  = a refusal's stdout names its fix; a malfunction has no such text, so
#         its stderr is the clue
# usage: _as_release_gate_quote verdict=<v> stdout=<text> stderr=<text>
######################################################################
_as_release_gate_quote() {
  local verdict="" stdout_text="" stderr_text=""
  local arg
  for arg in "$@"; do
    case "$arg" in
      verdict=*) verdict="${arg#verdict=}" ;;
      stdout=*) stdout_text="${arg#stdout=}" ;;
      stderr=*) stderr_text="${arg#stderr=}" ;;
    esac
  done
  if [[ "$verdict" == "malfunction" && -n "$stderr_text" ]]; then
    echo "${stdout_text:+$stdout_text$'\n'}$stderr_text"
    return 0
  fi
  echo "$stdout_text"
}

######################################################################
# .what = one gate's detail entry: a head line, then the quoted body
# .why  = the entry is encoded here and decoded by _as_release_gate_entry_head and
#         _as_release_gate_entry_body, so the separator is named once
# usage: _as_release_gate_entry detail=<one line> quoted=<multiline text>
######################################################################
_as_release_gate_entry() {
  local detail="" quoted=""
  local arg
  for arg in "$@"; do
    case "$arg" in
      detail=*) detail="${arg#detail=}" ;;
      quoted=*) quoted="${arg#quoted=}" ;;
    esac
  done
  printf '%s\n%s' "$detail" "$quoted"
}

######################################################################
# .what = the head line of a detail entry
# usage: _as_release_gate_entry_head entry=<entry>
######################################################################
_as_release_gate_entry_head() {
  local entry="${1#entry=}"
  echo "${entry%%$'\n'*}"
}

######################################################################
# .what = the quoted body of a detail entry
# usage: _as_release_gate_entry_body entry=<entry>
######################################################################
_as_release_gate_entry_body() {
  local entry="${1#entry=}"
  # no newline means no body: a $(...) cut the last newline off "detail\n"
  [[ "$entry" == *$'\n'* ]] || return 0
  echo "${entry#*$'\n'}"
}

######################################################################
# .what = the worst answer so far: malfunction (1) over refusal (2) over pass (0)
# .why  = one rank, declared once, so no caller re-derives which answer wins
# usage: _as_release_gate_worst verdict=<v> prior=<0|1|2>
######################################################################
_as_release_gate_worst() {
  local verdict="" prior=0
  local arg
  for arg in "$@"; do
    case "$arg" in
      verdict=*) verdict="${arg#verdict=}" ;;
      prior=*) prior="${arg#prior=}" ;;
    esac
  done
  if [[ "$verdict" == "malfunction" ]]; then
    echo 1
    return 0
  fi
  if [[ "$verdict" == "refused" && "$prior" -eq 0 ]]; then
    echo 2
    return 0
  fi
  echo "$prior"
}

######################################################################
# .what = run every gate; record each verdict
# .why  = every gate runs, so one call shows every refusal; the worst answer
#         wins: malfunction (1) over refusal (2) over pass (0)
######################################################################
run_release_gates() {
  local into="" from="" mode=""
  local arg
  for arg in "$@"; do
    case "$arg" in
      into=*) into="${arg#into=}" ;;
      from=*) from="${arg#from=}" ;;
      mode=*) mode="${arg#mode=}" ;;
    esac
  done

  RELEASE_GATE_COUNT=0
  RELEASE_GATE_WORST=0
  RELEASE_GATE_LABELS=()
  RELEASE_GATE_SLUGS=()
  RELEASE_GATE_VERDICTS=()
  RELEASE_GATE_DETAILS=()

  local root
  root=$(git rev-parse --show-toplevel) || _halt_release_gates_malfunction cause="git could not find the repo root"

  # an abort frees the gate and its temp files at once; the EXIT trap is the
  # caller's own, so only the abort signals are taken, and given back after
  local prior_traps
  prior_traps=$(trap -p INT TERM HUP)
  trap '_stop_release_gates_on_abort code=130' INT
  trap '_stop_release_gates_on_abort code=143' TERM
  trap '_stop_release_gates_on_abort code=129' HUP

  # get the gate paths before the loop, apart from it: a fault in the search must
  # halt the release, never read as "no gates" (a process substitution hides it)
  local gate_paths
  gate_paths=$(_get_all_release_gate_paths root="$root") || _halt_release_gates_malfunction cause="the gates could not be found"

  local gate_path
  while IFS= read -r gate_path; do
    [[ -z "$gate_path" ]] && continue

    _run_one_release_gate root="$root" gate="$gate_path" into="$into" from="$from" mode="$mode"

    local verdict detail quoted
    local empty_stdout="false"
    [[ -z "$RELEASE_GATE_ONE_STDOUT" ]] && empty_stdout="true"
    verdict=$(_as_release_gate_verdict outcome="$RELEASE_GATE_ONE_OUTCOME" rc="$RELEASE_GATE_ONE_RC" empty_stdout="$empty_stdout")
    detail=$(_as_release_gate_detail outcome="$RELEASE_GATE_ONE_OUTCOME" rc="$RELEASE_GATE_ONE_RC" empty_stdout="$empty_stdout")
    quoted=$(_as_release_gate_quote verdict="$verdict" stdout="$RELEASE_GATE_ONE_STDOUT" stderr="$RELEASE_GATE_ONE_STDERR")

    RELEASE_GATE_LABELS+=("$(_as_release_gate_label path="$gate_path")")
    RELEASE_GATE_SLUGS+=("$(basename "$gate_path" .sh)")
    RELEASE_GATE_VERDICTS+=("$verdict")
    if [[ "$verdict" == "pass" ]]; then
      RELEASE_GATE_DETAILS+=("")
    else
      RELEASE_GATE_DETAILS+=("$(_as_release_gate_entry detail="$detail" quoted="$quoted")")
    fi
    RELEASE_GATE_COUNT=$((RELEASE_GATE_COUNT + 1))
    RELEASE_GATE_WORST=$(_as_release_gate_worst verdict="$verdict" prior="$RELEASE_GATE_WORST")
  done <<<"$gate_paths"

  # give the abort signals back as the caller had them: clear ours, then
  # reinstate each prior handler the caller had set
  trap - INT TERM HUP
  if [[ -n "$prior_traps" ]]; then eval "$prior_traps"; fi
  return 0
}

######################################################################
# .what = "gate" for one, "gates" for any other count
# .why  = every verdict line reads "N of M gate(s)"; the vision's samples say
#         "1 of 1 gate", never "1 of 1 gates"
# usage: as_release_gate_noun "$RELEASE_GATE_COUNT"
######################################################################
as_release_gate_noun() {
  if [[ "$1" -eq 1 ]]; then
    echo "gate"
    return 0
  fi
  echo "gates"
}

######################################################################
# .what = the verdict line of the gates footer; empty when no gate answered
# .why  = one composer for the sentence, so the main flow reads as narrative:
#         apply says "N of N passed"; a plan says what apply would meet
# usage: as_release_gates_footer_verdict mode=apply|plan
######################################################################
as_release_gates_footer_verdict() {
  local mode=""
  local arg
  for arg in "$@"; do
    case "$arg" in
      mode=*) mode="${arg#mode=}" ;;
    esac
  done
  [[ "$RELEASE_GATE_COUNT" -eq 0 ]] && return 0

  local blocked
  blocked=$(get_release_gates_blocked_count)
  # the sentence derives from the verdicts in both modes, so it cannot say "passed" over a block
  if [[ "$blocked" -gt 0 ]]; then
    local noun
    noun=$(as_release_gate_noun "$RELEASE_GATE_COUNT")
    local cause="blocked by $blocked of $RELEASE_GATE_COUNT $noun"
    [[ "$RELEASE_GATE_WORST" -eq 1 ]] && cause="$cause; $(get_release_gates_unanswered_count) could not answer"
    [[ "$mode" == "plan" ]] && cause="apply would be $cause"
    echo "$cause"
    return 0
  fi
  echo "$RELEASE_GATE_COUNT of $RELEASE_GATE_COUNT passed"
}

######################################################################
# .what = the count of gates that did not pass
# .why  = the refusal and the plan footer each say "N of M", so one count serves both
######################################################################
get_release_gates_blocked_count() {
  local verdict count=0
  for verdict in "${RELEASE_GATE_VERDICTS[@]:-}"; do
    [[ -n "$verdict" && "$verdict" != "pass" ]] && count=$((count + 1))
  done
  echo "$count"
}

######################################################################
# .what = the count of gates that could not answer
# .why  = the malfunction header says "N could not answer"; the blocked count
#         spans refusals too, so the two counts differ
######################################################################
get_release_gates_unanswered_count() {
  local verdict count=0
  for verdict in "${RELEASE_GATE_VERDICTS[@]:-}"; do
    [[ "$verdict" == "malfunction" ]] && count=$((count + 1))
  done
  echo "$count"
}

######################################################################
# .what = the slug of the first gate that could not answer; empty if none
# .why  = the hint names the one command that runs that gate alone. a gate sits
#         under skills/, so rhx runs it by its slug
######################################################################
get_first_malfunction_release_gate_slug() {
  local index
  for ((index = 0; index < RELEASE_GATE_COUNT; index++)); do
    if [[ "${RELEASE_GATE_VERDICTS[$index]}" == "malfunction" ]]; then
      echo "${RELEASE_GATE_SLUGS[$index]}"
      return 0
    fi
  done
}

######################################################################
# .what = print each gate as a tree item, its quoted output nested beneath
# .why  = the gate owns what it says; the release owns only where it sits
# usage: _print_release_gate_items base="   " closed=true|false
#        closed=true: a verdict line follows, so every item takes ├─
######################################################################
_print_release_gate_items() {
  local base="" closed="false"
  local arg
  for arg in "$@"; do
    case "$arg" in
      base=*) base="${arg#base=}" ;;
      closed=*) closed="${arg#closed=}" ;;
    esac
  done

  local index branch cont verdict glyph detail head rest
  for ((index = 0; index < RELEASE_GATE_COUNT; index++)); do
    branch="├─"
    cont="│"
    if _is_last_release_gate_item index="$index" closed="$closed"; then
      branch="└─"
      cont=" "
    fi
    verdict="${RELEASE_GATE_VERDICTS[$index]}"
    glyph=$(_as_release_gate_glyph verdict="$verdict")
    if [[ "$verdict" == "pass" ]]; then
      echo "${base}${branch} ${RELEASE_GATE_LABELS[$index]} ${glyph}"
      continue
    fi
    detail="${RELEASE_GATE_DETAILS[$index]}"
    head=$(_as_release_gate_entry_head entry="$detail")
    rest=$(_as_release_gate_entry_body entry="$detail")
    echo "${base}${branch} ${RELEASE_GATE_LABELS[$index]} ${glyph} ${head}"
    if [[ -n "$rest" ]]; then
      _print_release_gate_quote base="${base}${cont}" text="$rest"
    fi
  done
}

######################################################################
# .what = the glyph of a verdict: ✓ pass, ✋ refused, 💥 malfunction
# usage: _as_release_gate_glyph verdict=<v>
######################################################################
_as_release_gate_glyph() {
  case "${1#verdict=}" in
    pass) echo "✓" ;;
    refused) echo "✋" ;;
    *) echo "💥" ;;
  esac
}

######################################################################
# .what = whether an item is the last branch of its tree
# .why  = the last item takes └─ unless a verdict line follows (closed=true)
# usage: _is_last_release_gate_item index=<n> closed=true|false
######################################################################
_is_last_release_gate_item() {
  local index="" closed="false"
  local arg
  for arg in "$@"; do
    case "$arg" in
      index=*) index="${arg#index=}" ;;
      closed=*) closed="${arg#closed=}" ;;
    esac
  done
  [[ "$closed" != "true" && $((index + 1)) -eq "$RELEASE_GATE_COUNT" ]]
}

######################################################################
# .what = print a gate's quoted output in a bar-edged block, one line per line
# .why  = the gate owns what it says; the release owns only where it sits
# usage: _print_release_gate_quote base=<indent> text=<multiline>
######################################################################
_print_release_gate_quote() {
  local base="" text=""
  local arg
  for arg in "$@"; do
    case "$arg" in
      base=*) base="${arg#base=}" ;;
      text=*) text="${arg#text=}" ;;
    esac
  done
  local line
  echo "${base}  ├─"
  echo "${base}  │"
  while IFS= read -r line; do
    echo "${base}  │  ${line}"
  done <<<"$text"
  echo "${base}  │"
  echo "${base}  └─"
}

######################################################################
# .what = render the refusal for a blocked apply, on both streams
# .why  = the class follows the worst answer: malfunction → 💥 exit 1,
#         refusal → ✋ exit 2. the caller exits with RELEASE_GATE_WORST
# usage: emit_release_gates_refusal into=prod from=<branch>
######################################################################
emit_release_gates_refusal() {
  local into="" from=""
  local arg
  for arg in "$@"; do
    case "$arg" in
      into=*) into="${arg#into=}" ;;
      from=*) from="${arg#from=}" ;;
    esac
  done
  local blocked
  blocked=$(get_release_gates_blocked_count)

  local first_malfunction_slug
  first_malfunction_slug=$(get_first_malfunction_release_gate_slug)

  emit_both "$(
    print_turtle_header "bummer dude..."
    print_tree_start "git.release --into $into --mode apply"
    if [[ "$RELEASE_GATE_WORST" -eq 1 ]]; then
      local unanswered
      unanswered=$(get_release_gates_unanswered_count)
      print_tree_malfunction "blocked by $blocked of $RELEASE_GATE_COUNT release $(as_release_gate_noun "$RELEASE_GATE_COUNT"); $unanswered could not answer"
    else
      print_tree_constraint "blocked by $blocked of $RELEASE_GATE_COUNT release $(as_release_gate_noun "$RELEASE_GATE_COUNT")"
    fi
    _print_release_gate_items base="      " closed=false
    if [[ "$RELEASE_GATE_WORST" -eq 1 ]]; then
      print_coconut_hint \
        "a gate that cannot answer never reads as a pass; run it alone to see why" \
        "rhx $first_malfunction_slug --into $into --from $from --mode plan"
    else
      print_coconut_hint \
        "each gate names its own fix; once fixed, apply again. no release use was spent" \
        "rhx git.release --into $into --mode apply"
    fi
  )"
}

######################################################################
# .what = the footer a pass or a plan preview shows, on stdout
# .why  = a caller sees that gates ran and what they said, with no extra command
# usage: print_release_gates_footer verdict="2 of 2 passed"
######################################################################
print_release_gates_footer() {
  local verdict=""
  local arg
  for arg in "$@"; do
    case "$arg" in
      verdict=*) verdict="${arg#verdict=}" ;;
    esac
  done
  [[ "$RELEASE_GATE_COUNT" -eq 0 ]] && return 0
  echo ""
  echo "🐚 release gates"
  _print_release_gate_items base="   " closed=true
  echo "   └─ verdict: $verdict"
}
