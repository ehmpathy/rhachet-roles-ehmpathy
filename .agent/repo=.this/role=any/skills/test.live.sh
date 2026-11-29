#!/usr/bin/env bash
######################################################################
# .what = run the live integration tier: suites gated on TEST_LIVE=<mechanism>
#
# .why  = a live suite runs only when TEST_LIVE names its mechanism, so ci
#         never needs the credential. that gate is a demand for proof, not a
#         skip: a verification pass must still run it. an env prefix on the
#         call is unpaved, so this skill sets the flag and hands off to the
#         paved git.repo.test, which unlocks the test keyrack itself
#
# usage:
#   rhx test.live --mechanism github --scope path://git.pull.watch.github.real
#   rhx test.live --mechanism github --scope path://<suite> --scope name://case4
#
# guarantee:
#   - sets TEST_LIVE to the one named mechanism, then runs
#     `rhx git.repo.test --what integration --mode apply` with each --scope
#   - refuses with exit 2 when --mechanism or --scope is absent, or the
#     mechanism is not one a suite gates on
#   - exits with git.repo.test's own code: 0 passed, 1 malfunction, 2 constraint
######################################################################

set -euo pipefail

MECHANISM=""
SCOPES=()

# .what = name a caller fault on both streams, with its fix, then exit 2
refuse() {
  local block
  block="✋ ConstraintError: $1

🥥 did you know?
   └─ rhx test.live --mechanism github --scope path://git.pull.watch.github.real"
  printf '%s\n' "$block"
  printf '%s\n' "$block" >&2
  exit 2
}

while [[ $# -gt 0 ]]; do
  case $1 in
    # rhachet passes these - ignore them
    --skill|--repo|--role)
      shift $(( $# > 1 ? 2 : 1 ))
      ;;
    --mechanism)
      MECHANISM="${2:-}"
      shift $(( $# > 1 ? 2 : 1 ))
      ;;
    --scope)
      SCOPES+=("--scope" "${2:-}")
      shift $(( $# > 1 ? 2 : 1 ))
      ;;
    --help|-h)
      echo "🐢 heres the wave..."
      echo ""
      echo "🐚 test.live"
      echo "   ├─ usage"
      echo "   │  └─ rhx test.live --mechanism github --scope path://<suite> [--scope name://<case>]"
      echo "   ├─ flags"
      echo "   │  ├─ --mechanism (required): the live service a suite gates on; one of: github"
      echo "   │  └─ --scope (required, repeats): passed to git.repo.test as given"
      echo "   └─ examples"
      echo "      └─ rhx test.live --mechanism github --scope path://git.pull.watch.github.real"
      exit 0
      ;;
    *)
      refuse "unknown argument: $1"
      ;;
  esac
done

[[ -n "$MECHANISM" ]] || refuse "--mechanism is required"
[[ "$MECHANISM" == "github" ]] || refuse "--mechanism must be github; given: $MECHANISM"
[[ ${#SCOPES[@]} -gt 0 ]] || refuse "--scope is required: a live run names the suite it proves"

REPO_ROOT="$(git rev-parse --show-toplevel 2> /dev/null)" || {
  block="✋ ConstraintError: not inside a git repo; a live run reads the suites of this repo

🥥 did you know?
   └─ cd into the rhachet-roles-ehmpathy repo, then rerun"
  printf '%s\n' "$block"
  printf '%s\n' "$block" >&2
  exit 2
}
export TEST_LIVE="$MECHANISM"
exec "$REPO_ROOT/node_modules/.bin/rhachet" run --skill git.repo.test \
  --what integration --mode apply "${SCOPES[@]}"
