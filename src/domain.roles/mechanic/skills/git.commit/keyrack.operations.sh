#!/usr/bin/env bash
######################################################################
# .what = shared token operations for git skills: the keyrack fetch, the
#         ambient gh login read, and the walk an --auth value names
#
# .why  = single source of truth for token fetch logic
#         reused by git.commit.push, git.commit.set, the git.pull family,
#         and git.release
#
# usage:
#   source "$SKILL_DIR/../git.commit/keyrack.operations.sh"
#   TOKEN=$(fetch_github_token_by_auth auth=as-ehmpath miss_file="$miss")
#   TOKEN=$(fetch_github_token)   # keyrack only, as git.release reads it
######################################################################

######################################################################
# fetch_github_token
# fetch GitHub token from keyrack with proper JSON extraction
#
# usage: TOKEN=$(fetch_github_token)
# returns: token string or empty if not available
# exits: 0 on success, 1 on failure (with error to stderr)
######################################################################
# EXTERNAL_CALL_TIMEOUT bounds every call that leaves this process, so a
# stalled daemon or unreachable network can never hang the caller. the vision
# requires that a keyrack outage fail fast (so the fallback stays reachable),
# and a hang is worse than a failure — `timeout` converts a stall into a
# bounded non-zero exit that flows into the same empty-token path as any
# other failure.
#
# .why the name is GENERIC = it names the hazard it bounds (any call that
#        leaves this process), never one caller, so a second outbound call
#        takes the same bound without a rename.
#
# 🔴 .note = it stays DEFINED here, and was not lifted to
#         git.commit.operations.sh, because this file is a LEAF — it sources
#         no other, and keyrack.operations.integration.test.ts sources it
#         standalone. a lift would make the leaf depend on the ancestor and
#         break that contract.
EXTERNAL_CALL_TIMEOUT="${EXTERNAL_CALL_TIMEOUT:-30}"

######################################################################
# as_keyrack_status
#
# .what = the `.status` of one `keyrack get --json` reply
# .why  = keyrack names why a key was not granted (locked | absent | blocked),
#         and only that word tells which fix helps: an unlock for a locked key,
#         a human fill for an absent one
# .note = keyrack prints its json reply on stdout even when it exits non-zero
#         (an absent key exits 2), so read it whatever the exit code
#
# usage: status=$(as_keyrack_status "$json")
# returns: the status word, or empty if the reply does not parse
######################################################################
as_keyrack_status() {
  printf '%s' "${1:-}" | jq -r '.status // empty' 2>/dev/null || true
}

######################################################################
# fetch_github_token
#
# .note = optional named arg `status_file=<path>`: the keyrack status of the
#         last get (granted | locked | absent | blocked, or empty if it did not
#         parse) is written there. a caller reads it to name the right fix;
#         the token itself still rides stdout, so `$( )` callers lose naught
######################################################################
fetch_github_token() {
  local token=""
  local status_file="" arg
  for arg in "$@"; do
    case "$arg" in
      status_file=*) status_file="${arg#status_file=}" ;;
    esac
  done

  # find repo root for rhachet path
  local repo_root
  repo_root=$(git rev-parse --show-toplevel 2>/dev/null) || repo_root="."

  # capture stdout and stderr SEPARATELY across every rhachet call. stdout must
  # stay pure json for jq; stderr (a warn line, deprecation notice, or error) is
  # held apart so it can never bleed into the json stream. a merged `2>&1` would
  # feed a non-json line into jq — even when rhachet exits 0 but emits a stray
  # note on stderr — so jq fails, the token reads empty, and a HEALTHY keyrack is
  # misreported as unavailable (or, under the caller's set -euo pipefail, the run
  # aborts with a raw jq error instead of the guide). streams kept apart keep the
  # json clean and preserve the guide path (rule.forbid.failhide,
  # rule.forbid.maintenance-hazards). the captured stderr is forwarded onward as
  # the guide cause when the fetch fails (see the surface note below the calls).
  local stderr_file
  stderr_file=$(mktemp)

  # try keyrack get with --json for proper extraction (time-bounded)
  local keyrack_exit=0
  local keyrack_stdout
  keyrack_stdout=$(timeout "$EXTERNAL_CALL_TIMEOUT" "$repo_root/node_modules/.bin/rhachet" keyrack get \
    --key EHMPATHY_SEATURTLE_GITHUB_TOKEN \
    --env prep \
    --allow-dangerous \
    --json 2>>"$stderr_file") || keyrack_exit=$?

  # the status of the get, read whatever its exit code
  local keyrack_status
  keyrack_status=$(as_keyrack_status "$keyrack_stdout")

  # primary attempt: parse the token when the keyrack get succeeded
  if [[ $keyrack_exit -eq 0 ]]; then
    token=$(echo "$keyrack_stdout" | jq -r '.grant.key.secret // empty')
  fi

  # fallback (guarded on the SAME condition — no else, so the narrative stays
  # linear per rule.forbid.else-branches): only when the primary get failed,
  # unlock the ehmpath keyrack and retry, both calls time-bounded.
  if [[ $keyrack_exit -ne 0 ]]; then
    timeout "$EXTERNAL_CALL_TIMEOUT" "$repo_root/node_modules/.bin/rhachet" keyrack unlock \
      --owner ehmpath --prikey "$HOME/.ssh/ehmpath" --env prep \
      --key EHMPATHY_SEATURTLE_GITHUB_TOKEN >/dev/null 2>>"$stderr_file" || true

    local fallback_exit=0
    local fallback_stdout
    fallback_stdout=$(timeout "$EXTERNAL_CALL_TIMEOUT" "$repo_root/node_modules/.bin/rhachet" keyrack get \
      --key EHMPATHY_SEATURTLE_GITHUB_TOKEN \
      --owner ehmpath \
      --env prep \
      --allow-dangerous \
      --json 2>>"$stderr_file") || fallback_exit=$?
    keyrack_status=$(as_keyrack_status "$fallback_stdout")

    # parse the retry token when the fallback get succeeded (guard-clause, no else)
    if [[ $fallback_exit -eq 0 ]]; then
      token=$(echo "$fallback_stdout" | jq -r '.grant.key.secret // empty')
    fi
  fi

  # forward the captured stderr as the cause the caller surfaces in its guide,
  # but ONLY when no token was reached (the recovery path stays quiet on the
  # normal unlock-then-retry). the callers (git.commit.push/set) wrap this call
  # with `2>"$TOKEN_FETCH_ERR_FILE"` specifically to diagnose a real keyrack
  # failure — network timeout, locked keyrack, daemon down — so discarding it
  # would hide the cause and collapse every failure into one generic guide
  # (rule.forbid.failhide, rule.forbid.behavior-hazards). the stderr is first
  # sanitized: sed drops ansi color sequences, tr drops the remaining control
  # chars (keep \t \n \r for a readable multi-line cause) — so it reads clean in
  # the guide tree AND stays valid once escape_json_string folds it into the
  # {"error":"..."} json path (a raw control char would break that parse).
  if [[ -z "$token" ]]; then
    sed -e 's/\x1b\[[0-9;]*[a-zA-Z]//g' "$stderr_file" \
      | tr -d '\000-\010\013\014\016-\037' >&2
  fi
  rm -f "$stderr_file"

  # hand the status of the last get to a caller that asked for it
  [[ -n "$status_file" ]] && printf '%s' "$keyrack_status" >"$status_file"

  echo "$token"
}

######################################################################
# is_gh_auth_failure
#
# .what = judge whether a failed gh pr-op failed for lack of a usable credential
# .why  = the two-fix guide must fire only on a pr-open auth failure, per the
#         vision's "guide fires only where it helps" — an unrelated gh failure
#         (protected branch, no commits, rate limit) must NOT misdirect the
#         caller to re-auth. match only the signatures gh emits with no token.
# .fragility = this gates the guide on gh's freeform stderr text, and gh is a
#         third-party cli. if a gh release rewords an auth error, a real auth
#         failure would slip past this match and the guide would go silent.
#         `external.contracts.integration.test.ts` runs the REAL gh with no
#         credential and asserts this match holds on its live output, so a
#         reword goes red rather than silent. push `[case27]` locks the
#         negative path (a NON-auth gh failure must NOT match).
# .note = it lives in this LEAF, not in git.commit.push.sh, so a test can
#         source it alone — push.sh runs top-level code on source.
#
# usage: is_gh_auth_failure "$GH_OUTPUT" && emit_gh_auth_guide ...
######################################################################
is_gh_auth_failure() {
  # note: `grep -q <<<` (not `echo | grep -q`) avoids a SIGPIPE race under
  # pipefail, where grep -q closes the pipe on first match and echo dies with 141
  grep -qiE 'authentication|authenticate|unauthorized|http 401|bad credentials|gh auth login|not logged in|gh_token' <<< "$1"
}

######################################################################
# seaturtle identities — single source of truth
#
# .what = the two commit-author identities a token can map to
# .why  = derive, predicate, and verify all reference these; one place to
#         update keeps them in sync (e.g. after an app rename)
#
# the app bot:
#   verified: gh api users/ehm-a-seaturtle[bot]  → id 295111357, type Bot
#             graphql viewer under a ghs_ token  → login ehm-a-seaturtle[bot], databaseId 295111357
#   the numeric id is the stable anchor github uses to link a commit to the
#   bot account (via the noreply email), so the squash collapses contributors
#   even if the app display name changes; the id survives app renames.
######################################################################

# standard seaturtle (turtle user / PAT) — also the fail-safe default
SEATURTLE_STANDARD_NAME="seaturtle[bot]"
SEATURTLE_STANDARD_EMAIL="seaturtle@ehmpath.com"

# app installation bot
SEATURTLE_APP_BOT_NAME="ehm-a-seaturtle[bot]"
SEATURTLE_APP_BOT_ID="295111357"
SEATURTLE_APP_BOT_EMAIL="${SEATURTLE_APP_BOT_ID}+${SEATURTLE_APP_BOT_NAME}@users.noreply.github.com"

######################################################################
# the clone's own GITHUB ACCOUNT
#
# .what = the github user account a clone works as on its own machine. a
#         THIRD identity, and a different kind from the two above: those two
#         are identities we COMMIT as, this is the one the clone's machine
#         may carry in its git config.
#
# .why  = a sponsor is read from the machine's git config where no bind
#         exists. a git config that names THIS account marks the clone's
#         machine, where no human is present to answer; with no declaration
#         here, the clone would be named as its own sponsor and the commit
#         would record zero humans — the very defect the sponsor gate exists
#         to remove (#645, commit ahbode/svc-jobs@a1635ea).
#
# .why  = it is declared HERE, beside its siblings, so the identity checks
#         CITE the roster rather than invent one. an org that adds a clone
#         account updates this block, and every guard follows.
#
# 🔴 .note = this is a single-entry roster. a
#         second clone identity, once provisioned, is invisible to the
#         clone's-machine check until a human adds it here — no lint or CI
#         check enforces the update. see
#         `dreams/v2026_09_15.fix.the-clone-identity-roster-has-no-growth-
#         check.md` for the fuller shape of a repair.
#
# 🔴 .note = deliberately NOT added to `is_one_seaturtle_identity_name`. that
#         predicate answers "may this author push?", and this account never
#         authors a commit. to widen it would change the push guard, which
#         this account has no business to touch.
#
#   verified first-party, 2026-09-10:
#     $ gh api -X GET user --jq '{login, id, name, type}'
#     {"id":259600029,"login":"ehm-seaturtle","name":"Seaturtle of'Ehmpathy","type":"User"}
#
#   ⚠️ note `type` reads "User", never "Bot" — the clone owns an ordinary,
#      human-shaped account, which is why no ATTRIBUTE of the identity can
#      separate it from a person and why this explicit declaration is owed.
SEATURTLE_CLONE_LOGIN="ehm-seaturtle"
SEATURTLE_CLONE_ID="259600029"
SEATURTLE_CLONE_NAME="Seaturtle of'Ehmpathy"
SEATURTLE_CLONE_EMAIL="${SEATURTLE_CLONE_ID}+${SEATURTLE_CLONE_LOGIN}@users.noreply.github.com"

######################################################################
# get_one_seaturtle_identity
# derive the seaturtle commit-author identity from a github token's kind
#
# .what = maps a token to the seaturtle author name + email that fits it
# .why  = github squash sets the squash-commit author to the PR opener.
#         to land 2 contributors (seaturtle + human) the commit author
#         must equal whoever opens the PR. opener identity follows the
#         token kind, so we derive the author from the token kind too.
#
# token kinds:
#   ghs_*                  app installation token  → app bot
#   ghp_* / github_pat_*   personal access token   → standard seaturtle (turtle user)
#   empty / unknown        fail-safe               → standard seaturtle
#
# usage: IFS=$'\t' read -r name email < <(get_one_seaturtle_identity "$token")
# returns: "<name>\t<email>" on stdout
######################################################################
get_one_seaturtle_identity() {
  local token="${1:-}"

  # app installation token → app bot
  if [[ "$token" == ghs_* ]]; then
    printf '%s\t%s\n' "$SEATURTLE_APP_BOT_NAME" "$SEATURTLE_APP_BOT_EMAIL"
    return 0
  fi

  # pat (classic or fine-grained) or empty/unknown → standard
  printf '%s\t%s\n' "$SEATURTLE_STANDARD_NAME" "$SEATURTLE_STANDARD_EMAIL"
}

######################################################################
# is_one_seaturtle_identity_name
#
# .what = predicate: is this author name one of our seaturtle bots?
# .why  = push guard must accept commits from either identity
#         (standard seaturtle[bot] or the app bot), since
#         get_one_seaturtle_identity now picks based on token kind
#
# usage: if is_one_seaturtle_identity_name "$name"; then ...
# returns: exit 0 if name matches a known seaturtle identity, else 1
######################################################################
is_one_seaturtle_identity_name() {
  local name="${1:-}"

  [[ "$name" == "$SEATURTLE_STANDARD_NAME" || "$name" == "$SEATURTLE_APP_BOT_NAME" ]]
}

######################################################################
# is_one_seaturtle_identity_email
#
# .what = predicate: is this address one of our seaturtle bots?
# .why  = the EMAIL twin of the name predicate above, and it exists so the
#         roster has ONE owner on both halves.
#
# 🔴 .why = `git.commit.sponsor`'s identity backstop ran the name half
#        through the predicate above and compared the email half INLINE,
#        against these constants directly. that asymmetry is a second
#        decision point beside a declared source of truth: a third identity
#        added HERE would be caught by name and MISSED by email, and the
#        only symptom would be a clone that can sponsor itself under its own
#        address — the exact defect the whole wish exists to close.
#
# usage: if is_one_seaturtle_identity_email "$email"; then ...
# returns: exit 0 if the address matches a declared seaturtle identity
######################################################################
is_one_seaturtle_identity_email() {
  local email="${1:-}"

  [[ "$email" == "$SEATURTLE_STANDARD_EMAIL" || "$email" == "$SEATURTLE_APP_BOT_EMAIL" ]]
}

######################################################################
# is_one_seaturtle_identity_clone
#
# .what = predicate: is this name or email the CLONE's own github account —
#         the identity the clone's machine may carry in its git config —
#         rather than a bot identity?
#
# .why  = a THIRD roster entry beside the two above, and it names the one
#         a maintainer is least likely to remember to edit in two places:
#         `git.commit.sponsor.sh`'s clone check compared `$name`/`$email`
#         against `SEATURTLE_CLONE_NAME`/`SEATURTLE_CLONE_EMAIL` inline,
#         which put a second decision point beside the declared source of
#         truth — a rename of the clone account, or a second clone, would be
#         caught by one predicate and missed by a raw comparison the roster
#         does not own. this restores the symmetry the two siblings above
#         already hold.
#
# usage: if is_one_seaturtle_identity_clone name="$name" email="$email"; then ...
# returns: exit 0 if either half matches the clone's own account
######################################################################
is_one_seaturtle_identity_clone() {
  local name="" email="" arg
  for arg in "$@"; do
    case "$arg" in
      name=*) name="${arg#name=}" ;;
      email=*) email="${arg#email=}" ;;
    esac
  done

  [[ "$name" == "$SEATURTLE_CLONE_NAME" || "$email" == "$SEATURTLE_CLONE_EMAIL" ]]
}

######################################################################
# get_all_seaturtle_identity_logins
#
# .what = the github logins of every seaturtle identity, as a json array
# .why  = the LOGIN twin of the three predicates above, so the roster keeps
#         one owner on this half too. a pr review names its author by login
#         only; `ehm-seaturtle` reads `type: User` there, so no attribute
#         marks it a robot, and only the roster can. a caller that listed
#         these constants itself would be a second decision point that a new
#         roster entry would miss.
# .note = `seaturtle[bot]` is a commit-author NAME; the standard identity
#         reviews through whatever account holds its pat, so this entry is
#         belt-and-braces, never the sole mark. any `[bot]` login is already
#         excluded by counts_as_approver (git.release). the app bot's login was read
#         live (graphql viewer under a ghs_ token → `ehm-a-seaturtle[bot]`)
#
# usage: robot_logins=$(get_all_seaturtle_identity_logins)
# returns: json array of logins, e.g. ["ehm-seaturtle","seaturtle[bot]",...]
######################################################################
get_all_seaturtle_identity_logins() {
  jq -cn \
    --arg clone "$SEATURTLE_CLONE_LOGIN" \
    --arg standard "$SEATURTLE_STANDARD_NAME" \
    --arg appbot "$SEATURTLE_APP_BOT_NAME" \
    '[$clone, $standard, $appbot]'
}

######################################################################
# assert_token_identity_in_sync
#
# .what = fail loud if an app token's live bot account does not match the
#         app-bot identity we hardcode for it
# .why  = the "2 contributors on squash" guarantee depends on the commit
#         author email carrying the SAME bot user id github uses when the
#         app opens the PR. if the token is swapped for a different app
#         (different bot id), the squash would silently show a 3rd
#         contributor. fail fast on a proven mismatch instead.
#
# scope:
#   - only app tokens (ghs_) carry an app-bot identity to verify
#   - graphql `viewer` is the reliable whoami for ghs_ tokens
#     (REST /user 403s for installation tokens — verified)
#   - a probe that cannot run (no gh, no network) does NOT block: the
#     guarantee is broken only by a WRONG id, and the push guard is a
#     backstop on the author name
#
# usage: assert_token_identity_in_sync "$token" [skill=<caller name>]
# returns: exit 0 if in sync (or not verifiable), exit 1 on proven mismatch
######################################################################
assert_token_identity_in_sync() {
  local token="${1:-}"
  # the refusal names the skill that called it, as every refusal tree does
  local skill="git.commit"
  [[ "${2:-}" == skill=* ]] && skill="${2#skill=}"

  # only app tokens carry an app-bot identity to verify
  [[ "$token" == ghs_* ]] || return 0

  # skip if gh is unavailable — do not block commits on a missing probe tool
  command -v gh >/dev/null 2>&1 || return 0

  # whoami: graphql viewer resolves the bot account for a ghs_ token
  local viewer_json
  viewer_json=$(GH_TOKEN="$token" gh api graphql \
    -f query='query { viewer { login databaseId } }' 2>/dev/null || echo "")

  # if the probe could not run (network, etc), do not block
  [[ -n "$viewer_json" ]] || return 0

  local actual_login actual_id
  actual_login=$(echo "$viewer_json" | jq -r '.data.viewer.login // empty')
  actual_id=$(echo "$viewer_json" | jq -r '.data.viewer.databaseId // empty')

  # if the probe returned an unparseable body, do not block on an unknowable id
  [[ -n "$actual_id" ]] || return 0

  # fail loud on a proven mismatch. a token that maps to the WRONG bot would
  # silently add a 3rd squash contributor. a human fixes it (the token or the
  # roster), and the callers exit 2 — so it is a ✋ ConstraintError, and
  # the diagnosis rides BOTH streams — stdout for a human at the terminal or a
  # stdout-only consumer, stderr for log aggregation. the callers use this as a
  # bare `|| exit 2` guard, so if it spoke only to stderr the failure would read
  # as a silent-stdout dead end (rule.require.skill-output-streams: a failure
  # rides both streams). we build the message once, then echo it to each stream
  # (the portable dual-echo the codebase already uses in validate_enum_arg — `tee
  # /dev/stderr` is not portable to every spawned shell). plain text (not the json
  # guide shape) is intentional — a proven bot-id desync is a loud misconfiguration,
  # and a fail-loud diagnosis outranks format purity on this rare path.
  if [[ "$actual_id" != "$SEATURTLE_APP_BOT_ID" || "$actual_login" != "$SEATURTLE_APP_BOT_NAME" ]]; then
    # the same turtle header + tree frame as every refusal in the family
    local mismatch_msg
    mismatch_msg=$(
      echo "🐢 bummer dude..."
      echo ""
      echo "🐚 $skill"
      echo "   ├─ expected: $SEATURTLE_APP_BOT_NAME (id $SEATURTLE_APP_BOT_ID)"
      echo "   ├─ actual: ${actual_login:-<unknown>} (id ${actual_id:-<unknown>})"
      echo "   ├─ why: the commit-author email names the expected bot id; another bot adds a 3rd contributor on squash"
      echo "   └─ ✋ ConstraintError: github token identity out of sync with the expected app bot"
      echo ""
      echo "🥥 did you know?"
      echo "   ├─ a human fixes the token, or updates the seaturtle identities in keyrack.operations.sh"
      echo "   └─ rhx keyrack status --owner ehmpath"
    )
    echo "$mismatch_msg"
    echo "$mismatch_msg" >&2
    return 1
  fi

  return 0
}

######################################################################
# ehmpath robot user logins — the explicit list
#
# .what = github USER accounts that act as an ehmpath robot. the seaturtle
#         bots above are recognized by name; a user account carries no
#         attribute that marks it as a robot (`type` reads "User"), so each
#         one is declared here by hand.
#
# .why  = the ambient spot of `--auth as-ehmpath` pays only from an ehmpath
#         robot login, and the same check gates which login may open a pr.
#         a person's login never counts.
#
# 🔴 .note = a list apart from `is_one_seaturtle_identity_name`, on purpose.
#         that predicate guards the commit author and the sponsor gate; a user
#         account on this list neither authors a commit nor sponsors one.
######################################################################
EHMPATH_ROBOT_USER_LOGINS=("$SEATURTLE_CLONE_LOGIN")

######################################################################
# is_ehmpath_robot_login
#
# .what = predicate: is this github login an ehmpath robot — a seaturtle bot,
#         or a user account on the explicit robot list?
# .why  = one predicate gates both the ambient token and the pr opener, so a
#         person's gh login can never act under the robot label
#
# usage: if is_ehmpath_robot_login "$login"; then ...
# returns: exit 0 for a robot login, else 1
######################################################################
is_ehmpath_robot_login() {
  local login="${1:-}"
  [[ -n "$login" ]] || return 1

  # a seaturtle bot, by its declared name
  is_one_seaturtle_identity_name "$login" && return 0

  # a robot user account, by the explicit list
  local listed
  for listed in "${EHMPATH_ROBOT_USER_LOGINS[@]}"; do
    [[ "$login" == "$listed" ]] && return 0
  done
  return 1
}

######################################################################
# is_ehmpath_email
#
# .what = predicate: does this git email mark an ehmpath box?
# .why  = the first bar of the ambient spot: a box whose git email is not an
#         ehmpath email never has its gh login read at all
#
# an ehmpath email = any `@ehmpath.com` address, or an address on the roster
# above (the app bot's noreply, the clone's noreply). case-blind on the domain.
#
# usage: if is_ehmpath_email "$email"; then ...
# returns: exit 0 for an ehmpath email, else 1
######################################################################
is_ehmpath_email() {
  local email="${1:-}"
  [[ -n "$email" ]] || return 1

  # any @ehmpath.com address
  local email_lower
  email_lower=$(printf '%s' "$email" | tr '[:upper:]' '[:lower:]')
  [[ "$email_lower" == *@ehmpath.com ]] && return 0

  # a roster address
  is_one_seaturtle_identity_email "$email" && return 0
  [[ "$email" == "$SEATURTLE_CLONE_EMAIL" ]] && return 0
  return 1
}

######################################################################
# as_first_stderr_line
#
# .what = the first non-blank line of a captured stderr file, free of control
#         chars, for one miss line
# .why  = a fault names the tool's own words, but one line only: a miss line
#         sits inside a tree
######################################################################
as_first_stderr_line() {
  local file="${1:-}"
  [[ -s "$file" ]] || return 0
  sed -e $'s/\033\\[[0-9;]*[a-zA-Z]//g' "$file" \
    | tr -d '\000-\010\013\014\016-\037' \
    | awk 'NF { print; exit }'
}

######################################################################
# fetch_github_token_ambient
#
# .what = read the box's ambient gh login token, only where it is an ehmpath
#         robot's. four bars, in order; each ends the spot with a named miss:
#         1. `git config user.email` is an ehmpath email
#         2. `gh auth token` (GH_TOKEN and GITHUB_TOKEN stripped) yields a token
#         3. that token's login reads via graphql viewer — a fault is a miss
#         4. that login is an ehmpath robot login
#
# .why  = `--auth as-ehmpath` asks for an ehmpath TOKEN. a person's gh login on
#         a box with an ehmpath email is not one, so the login is checked too.
#
# .note = each read takes exit 1 (or empty stdout) as "none" and any other exit
#         as a fault, named with its exit and the tool's own words: a broken
#         git config or an absent gh never reads as "unset"
# .note = under NODE_ENV=test the gh reads refuse unless the test declares a
#         stub gh via EHMPATH_GH_STUB=1, so no test reads a real gh login
#
# usage: TOKEN=$(fetch_github_token_ambient miss_file=<path>)
# returns: the token on stdout, exit 0; or empty stdout, exit 1, and one miss
#          line (no `ambient:` prefix) in miss_file; or exit 3, when no scratch
#          file can be made, so the read never began
######################################################################
fetch_github_token_ambient() {
  local miss_file="" arg
  for arg in "$@"; do
    case "$arg" in
      miss_file=*) miss_file="${arg#miss_file=}" ;;
    esac
  done
  [[ -n "$miss_file" ]] || miss_file=/dev/null

  # exit 3 = the read cannot even begin (no scratch file); the walk re-raises it
  local err_file read_exit
  err_file=$(mktemp) || return 3

  # bar 1: the git email marks an ehmpath box
  local email=""
  read_exit=0
  email=$(git config user.email 2>"$err_file") || read_exit=$?
  if [[ $read_exit -ne 0 && $read_exit -ne 1 ]]; then
    printf '%s' "\`git config user.email\` failed (exit $read_exit): $(as_first_stderr_line "$err_file")" >"$miss_file"
    rm -f "$err_file"
    return 1
  fi
  if [[ -z "$email" ]]; then
    printf '%s' "git config user.email is unset" >"$miss_file"
    rm -f "$err_file"
    return 1
  fi
  if ! is_ehmpath_email "$email"; then
    printf '%s' "git config user.email = $email, not an ehmpath email" >"$miss_file"
    rm -f "$err_file"
    return 1
  fi

  # guard: a test never reads the real gh login
  if [[ "${NODE_ENV:-}" == "test" && "${EHMPATH_GH_STUB:-}" != "1" ]]; then
    printf '%s' "refused under NODE_ENV=test: no stub gh declared (set EHMPATH_GH_STUB=1 beside a stub gh on PATH)" >"$miss_file"
    rm -f "$err_file"
    return 1
  fi

  # bar 2: gh has a stored login token (env tokens stripped, so only the
  # stored login answers)
  local token=""
  read_exit=0
  token=$(timeout "$EXTERNAL_CALL_TIMEOUT" env -u GH_TOKEN -u GITHUB_TOKEN gh auth token 2>"$err_file") || read_exit=$?
  if [[ $read_exit -ne 0 && $read_exit -ne 1 ]]; then
    printf '%s' "\`gh auth token\` failed (exit $read_exit): $(as_first_stderr_line "$err_file")" >"$miss_file"
    rm -f "$err_file"
    return 1
  fi
  if [[ $read_exit -eq 1 || -z "$token" ]]; then
    printf '%s' "ehmpath email, but gh has no login" >"$miss_file"
    rm -f "$err_file"
    return 1
  fi

  # bar 3: the token's login reads, or the spot fails closed
  local login=""
  read_exit=0
  login=$(GH_TOKEN="$token" timeout "$EXTERNAL_CALL_TIMEOUT" gh api graphql \
    -f query='query { viewer { login } }' --jq '.data.viewer.login' 2>"$err_file") || read_exit=$?
  if [[ $read_exit -ne 0 || -z "$login" ]]; then
    printf '%s' "the gh login could not be read (graphql viewer failed): $(as_first_stderr_line "$err_file")" >"$miss_file"
    rm -f "$err_file"
    return 1
  fi
  rm -f "$err_file"

  # bar 4: the login is an ehmpath robot
  if ! is_ehmpath_robot_login "$login"; then
    printf '%s' "gh login $login is not an ehmpath robot login" >"$miss_file"
    return 1
  fi

  printf '%s\n' "$token"
  return 0
}

######################################################################
# get_github_token_refusal
#
# .what = ask github whether it accepts a token: one graphql viewer read
# .why  = a stale keyrack token is a miss in the keyrack spot, never a stop:
#         the walk must move on to the next spot, as for any other miss
#
# .note = under NODE_ENV=test the read runs only where the test declares a stub
#         gh (EHMPATH_GH_STUB=1), as for the ambient spot; else the token stands
#
# .note = only an HTTP 401 is a refusal, the one reply that asks a human for a
#         new token. any other failed read (a timeout, a 5xx, no network) says
#         github could not be asked; each is a miss, so the walk goes on
#
# usage: refusal=$(get_github_token_refusal "$token")
# returns: empty stdout when github accepts the token (or the read is skipped);
#          else one line: `github refused the token: …` on a 401, or
#          `github could not be asked: …` on any other failure
######################################################################
get_github_token_refusal() {
  local token="${1:-}"
  if [[ "${NODE_ENV:-}" == "test" && "${EHMPATH_GH_STUB:-}" != "1" ]]; then
    return 0
  fi

  local err_file read_exit=0 login=""
  err_file=$(mktemp) || return 0
  login=$(GH_TOKEN="$token" timeout "$EXTERNAL_CALL_TIMEOUT" gh api graphql \
    -f query='query { viewer { login } }' --jq '.data.viewer.login' 2>"$err_file") || read_exit=$?

  # github accepts the token
  if [[ $read_exit -eq 0 && -n "$login" ]]; then
    rm -f "$err_file"
    return 0
  fi

  # a 401 is github's refusal of the token itself
  if is_github_unauthorized_reply "$(cat "$err_file")"; then
    printf '%s\n' "github refused the token: $(as_first_stderr_line "$err_file")"
    rm -f "$err_file"
    return 0
  fi

  # any other failure: whether github accepts the token is unknown
  local detail
  detail=$(as_first_stderr_line "$err_file")
  [[ $read_exit -eq 124 ]] && detail="timed out after ${EXTERNAL_CALL_TIMEOUT}s"
  [[ -z "$detail" ]] && detail="gh exit $read_exit, no reply"
  printf '%s\n' "github could not be asked: $detail"
  rm -f "$err_file"
}

######################################################################
# is_github_unauthorized_reply
#
# .what = does gh's stderr carry github's HTTP 401?
# .why  = a 401 is the one reply that proves a token stale; one named home for
#         the match, so the refusal check reads as narrative
#
# usage: is_github_unauthorized_reply "$stderr_text"
######################################################################
is_github_unauthorized_reply() {
  local text="${1:-}"
  [[ "$text" == *"HTTP 401"* ]]
}

######################################################################
# fetch_github_token_by_auth
#
# .what = walk the token spots an `--auth` value names, in order:
#         as-ehmpath             keyrack, then ambient; a keyrack token that
#                                github refuses is a keyrack miss, so ambient
#                                still reads
#         as-ehmpath-via-keyrack keyrack only
#         as-ehmpath-via-ambient ambient only
#         as-human               no spot (the caller uses the gh login itself)
#
# .why  = one walk for every skill that takes `--auth`, so each value reads the
#         same spots everywhere and each miss names the same lines
#
# usage: TOKEN=$(fetch_github_token_by_auth auth=<value> [spot_file=<p>] \
#          [miss_file=<p>] [status_file=<p>])
# returns: the token on stdout (empty on a miss); in spot_file `keyrack` or
#          `ambient` for the spot that paid; in miss_file one line per spot
#          read and missed (`keyrack: …`, `ambient: …`); in status_file the
#          keyrack status. keyrack's own stderr passes through, as
#          `fetch_github_token` gives it.
######################################################################
fetch_github_token_by_auth() {
  local auth="" spot_file="" miss_file="" status_file="" arg
  for arg in "$@"; do
    case "$arg" in
      auth=*) auth="${arg#auth=}" ;;
      spot_file=*) spot_file="${arg#spot_file=}" ;;
      miss_file=*) miss_file="${arg#miss_file=}" ;;
      status_file=*) status_file="${arg#status_file=}" ;;
    esac
  done

  # scratch files for the spot reads
  # exit 3 = the walk cannot begin (no scratch file); the caller sees a malfunction
  local own_status own_miss misses=""
  own_status=$(mktemp) || return 3
  own_miss=$(mktemp) || { rm -f "$own_status"; return 3; }

  # spot 1: keyrack, for as-ehmpath and via-keyrack
  if [[ "$auth" == "as-ehmpath" || "$auth" == "as-ehmpath-via-keyrack" ]]; then
    local token_keyrack keyrack_status
    # a nonzero exit is the read itself broken, never a miss: it propagates
    local keyrack_rc=0
    token_keyrack=$(fetch_github_token status_file="$own_status") || keyrack_rc=$?
    if [[ $keyrack_rc -ne 0 ]]; then
      rm -f "$own_status" "$own_miss"
      return "$keyrack_rc"
    fi
    keyrack_status=$(cat "$own_status")
    [[ -n "$status_file" ]] && printf '%s' "$keyrack_status" >"$status_file"
    # a token github refuses (a stale or revoked one) is a miss in this spot
    local keyrack_refusal=""
    [[ -n "$token_keyrack" ]] && keyrack_refusal=$(get_github_token_refusal "$token_keyrack")
    if [[ -n "$token_keyrack" && -z "$keyrack_refusal" ]]; then
      [[ -n "$spot_file" ]] && printf '%s' "keyrack" >"$spot_file"
      rm -f "$own_status" "$own_miss"
      printf '%s\n' "$token_keyrack"
      return 0
    fi
    misses="keyrack: not granted${keyrack_status:+ ($keyrack_status)}"
    # a grant whose reply carried no secret is no grant; say so plainly
    [[ "$keyrack_status" == "granted" ]] && misses="keyrack: granted, but no token was read"
    [[ -n "$keyrack_refusal" ]] && misses="keyrack: granted, but $keyrack_refusal"
  fi

  # spot 2: ambient, for as-ehmpath and via-ambient
  if [[ "$auth" == "as-ehmpath" || "$auth" == "as-ehmpath-via-ambient" ]]; then
    # exit 0 is a token and exit 1 is a named miss, each fault of a read named in
    # its miss line; exit 3 is a read that could not begin, which propagates
    local token_ambient ambient_rc=0
    token_ambient=$(fetch_github_token_ambient miss_file="$own_miss") || ambient_rc=$?
    if [[ $ambient_rc -gt 1 ]]; then
      rm -f "$own_status" "$own_miss"
      return "$ambient_rc"
    fi
    if [[ -n "$token_ambient" ]]; then
      [[ -n "$spot_file" ]] && printf '%s' "ambient" >"$spot_file"
      rm -f "$own_status" "$own_miss"
      printf '%s\n' "$token_ambient"
      return 0
    fi
    misses="${misses:+$misses$'\n'}ambient: $(cat "$own_miss")"
  fi

  # a miss: hand each spot's line to the caller's guide
  [[ -n "$miss_file" ]] && printf '%s' "$misses" >"$miss_file"
  rm -f "$own_status" "$own_miss"
  echo ""
}

