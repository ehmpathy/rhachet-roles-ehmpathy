#!/usr/bin/env bash
######################################################################
# .what = clamp for domain.operations.lint: the scrubbed defect fails, the fix passes
#
# .why  = a lint that passes the blueprint it was built to catch is no
#         lint. each flag the defect taught must fire on the bad fixture,
#         and none may fire on the fixed one. the target flags must select
#         the set they name, and stdout must end in the reviewer contract.
#
# usage:
#   rhx domain.operations.lint.test
#
# guarantee:
#   - exit 0 = every case passed · exit 1 = a case failed
######################################################################
set -euo pipefail
set -f # the lint args carry globs for the lint to read, never for this shell to expand

# follow the link to the tracked file: rhx runs this from the role view, which git ignores, and the lint picks targets via git
SCRIPT_DIR="$(dirname "$(readlink -f "${BASH_SOURCE[0]}")")"
REPO_ROOT="$(git -C "$SCRIPT_DIR" rev-parse --show-toplevel)"
FIXTURES_REL="${SCRIPT_DIR#"$REPO_ROOT"/}/.test/domain.operations.lint"
LINT="$SCRIPT_DIR/domain.operations.lint.sh"
FAILS=0

# assert one case: label, expected exit code, the lint args (one string, word-split), then the text that must appear
assert_case() {
  local label="$1" exit_wanted="$2" lint_args="$3"
  shift 3
  local out exit_got
  set +e
  # shellcheck disable=SC2086
  out=$(bash "$LINT" $lint_args)
  exit_got=$?
  set -e
  if [[ "$exit_got" != "$exit_wanted" ]]; then
    echo "   ├─ ✗ $label: exit $exit_got, wanted $exit_wanted"
    echo "$out" | head -n 30
    FAILS=$((FAILS + 1))
    return
  fi
  local wanted
  for wanted in "$@"; do
    if [[ "$out" != *"$wanted"* ]]; then
      echo "   ├─ ✗ $label: absent from output: $wanted"
      FAILS=$((FAILS + 1))
      return
    fi
  done
  echo "   ├─ ✓ $label"
}

# assert text is absent: label, the lint args, then the text that must not appear
assert_absent() {
  local label="$1" lint_args="$2" unwanted="$3"
  local out
  set +e
  # shellcheck disable=SC2086
  out=$(bash "$LINT" $lint_args)
  set -e
  if [[ "$out" == *"$unwanted"* ]]; then
    echo "   ├─ ✗ $label: present in output: $unwanted"
    FAILS=$((FAILS + 1))
    return
  fi
  echo "   ├─ ✓ $label"
}

BAD="--from $FIXTURES_REL/blueprint.bad.md"
GOOD="--from $FIXTURES_REL/blueprint.good.md"

echo "🐚 domain.operations.lint.test"
assert_case "the defect fails: an orphan twin" 2 "$BAD" \
  "orphan-twin" "getOneDetectedLessonCost" "no twin \`getOneExpectedLessonCost\`"
assert_case "the defect fails: a qualifier before the noun" 2 "$BAD" \
  "qualifier-lead" "getOneDetectedLessonCost"
assert_case "the defect fails: a public step" 2 "$BAD" \
  "pipe-through" "getOneLessonCostSampleRange"
assert_case "the defect fails: misshapen twins" 2 "$BAD" \
  "twin-shape" "getOneLessonPriceExpected"
assert_case "the fix passes" 0 "$GOOD" \
  "no op-graph defects"
assert_case "the reviewer contract: a defect reads as blockers" 2 "$BAD" \
  "4 blockers" "0 nitpicks"
assert_case "the reviewer contract: a clean set reads as zero" 0 "$GOOD" \
  "0 blockers" "0 nitpicks"
assert_case "--paths-with selects the whole set" 2 "--paths-with $FIXTURES_REL/*.md" \
  "files read: 2" "orphan-twin"
assert_case "--paths-wout drops a file from the set" 0 "--paths-with $FIXTURES_REL/*.md --paths-wout $FIXTURES_REL/blueprint.bad.md" \
  "files read: 1" "blueprint.good.md" "0 blockers"
assert_absent "--paths-wout: the dropped file's defects never show" "--paths-with $FIXTURES_REL/*.md --paths-wout $FIXTURES_REL/blueprint.bad.md" \
  "getOneDetectedLessonCost"
assert_case "no target is refused" 2 "" \
  ""

if [[ "$FAILS" -gt 0 ]]; then
  echo "   └─ ✗ $FAILS case(s) failed"
  exit 1
fi
echo "   └─ ✓ every case passed"
