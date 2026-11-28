#!/usr/bin/env bash
######################################################################
# .what = atomic rubric review skill for arch-ambiguous-terms
#
# .why  = standalone rubric skill that:
#         - hardcodes rules for ambiguous term detection
#         - forwards all args to bhrain review
#         - composable by review.by aggregator
#         - directly callable for evals
#
# usage:
#   rhx review.rubric=arch-ambiguous-terms --paths 'src/**/*.ts'
#   rhx review.rubric=arch-ambiguous-terms --diffs since-main --mode pull
#   rhx review.rubric=arch-ambiguous-terms --help
#
# guarantee:
#   - hardcoded rules for this rubric
#   - all other args forwarded to rhx review
#   - exit codes: 0=pass, 1=malfunction, 2=findings
######################################################################

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# .note = no explicit keyrack unlock here.
#         in CI, keyrack reads creds from env vars (passthrough fallback).
#         locally, an active keyrack session (daemon) supplies creds.
#         a failed unlock (no host manifest in CI) would spawn an empty
#         daemon that poisons the env-var fallback, so we omit it.

# hardcoded rules for this rubric (multiple --rules for node glob)
RULES_1='.agent/repo=ehmpathy/role=architect/briefs/practices/domain.language/terms/rule.forbid.term.addition.synonym.md'
RULES_2='.agent/repo=ehmpathy/role=architect/briefs/practices/domain.language/terms/rule.forbid.overloaded-terms.md'

# refs for context
REFS='.agent/repo=ehmpathy/role=architect/briefs/practices/domain.language/terms/ref.reviewer.dont-bikeshed-terms.md'

# filter out --skill and its value from args (rhachet injects these)
# also extract --brain if provided
FILTERED_ARGS=()
BRAIN=""
SKIP_NEXT=false
CAPTURE_BRAIN=false
for arg in "$@"; do
  if [[ "$SKIP_NEXT" == "true" ]]; then
    SKIP_NEXT=false
    continue
  fi
  if [[ "$CAPTURE_BRAIN" == "true" ]]; then
    BRAIN="$arg"
    CAPTURE_BRAIN=false
    continue
  fi
  if [[ "$arg" == "--skill" ]]; then
    SKIP_NEXT=true
    continue
  fi
  if [[ "$arg" == "--brain" ]]; then
    CAPTURE_BRAIN=true
    continue
  fi
  FILTERED_ARGS+=("$arg")
done

# default brain if not specified
# .note = enables eval harness to pass --brain for brain comparison
if [[ -z "$BRAIN" ]]; then
  BRAIN='openrouter/deepseek/flash'
fi

# forward filtered args to bhrain review with rules
exec npx rhachet run --repo bhrain --skill review \
  --rules "$RULES_1" \
  --rules "$RULES_2" \
  --refs "$REFS" \
  --brain "$BRAIN" \
  "${FILTERED_ARGS[@]}"
