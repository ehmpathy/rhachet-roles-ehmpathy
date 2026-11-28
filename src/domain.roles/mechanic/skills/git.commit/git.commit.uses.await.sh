#!/usr/bin/env bash
######################################################################
# .what = wait until the global commit switch reads open, or a deadline passes
#
# .why  = a quota granted ahead of a scheduled switch open leaves a
#         clone to poll `git.commit.uses get` by hand; this reads the
#         meter on an interval so the clone runs it once, in the background
#
# usage:
#   git.commit.uses.await.sh --until 2026-11-18T02:30:00Z
#   git.commit.uses.await.sh --until 2026-11-18T02:30:00Z --every 120
#
# guarantee:
#   - read-only: calls `git.commit.uses get` alone; never grants or sets
#   - exit 0 = the meter reads, with no `global: blocked` line
#   - exit 2 = the deadline passed while the switch stayed shut
######################################################################

set -euo pipefail

UNTIL=""
EVERY=60

while [[ $# -gt 0 ]]; do
  case $1 in
    --until) UNTIL="$2"; shift 2 ;;
    --every) EVERY="$2"; shift 2 ;;
    --skill|--role|--repo) shift 2 ;;
    *) shift ;;
  esac
done

# reject absent deadline
if [[ -z "$UNTIL" ]]; then
  echo "✋ ConstraintError: --until <iso utc time> is required" >&2
  echo "   fix: git.commit.uses.await.sh --until 2026-11-18T02:30:00Z" >&2
  exit 2
fi
DEADLINE=$(date -u -d "$UNTIL" +%s)

# poll the meter until open or past the deadline
while true; do
  METER=$(npx rhachet run --skill git.commit.uses get 2>&1 || true)
  # an open switch drops the `global:` line; only `global: blocked` means shut
  if grep -q 'meter' <<<"$METER" && ! grep -q 'global: blocked' <<<"$METER"; then
    echo "🐢 switch open at $(date -u +%Y-%m-%dT%H:%M:%SZ)"
    echo "$METER"
    exit 0
  fi
  if (( $(date -u +%s) >= DEADLINE )); then
    echo "✋ ConstraintError: global commit switch still shut at the deadline $UNTIL" >&2
    echo "$METER" >&2
    exit 2
  fi
  echo "💤 shut at $(date -u +%H:%M:%SZ); next read in ${EVERY}s"
  sleep "$EVERY"
done
