#!/usr/bin/env bash
######################################################################
# .what = wait until the global commit switch reads open, or a deadline passes
#
# .why  = a quota granted ahead of a scheduled switch open leaves a
#         clone to poll `git.commit.uses get` by hand; this reads the
#         meter on an interval so the clone runs it once, in the background
#
# usage:
#   rhx git.commit.uses.await --until 2026-11-18T02:30:00Z
#   rhx git.commit.uses.await --until 2026-11-18T02:30:00Z --every 120
#
# guarantee:
#   - read-only: asks the commit gate's own reader, check_global_blocker; never grants or sets
#   - exit 0 = the reader says the global switch is open
#   - exit 1 = the reader broke; never mistaken for a shut switch
#   - exit 2 = the deadline passed while the switch stayed shut (a damaged
#     meter file reads as shut, as the gate reads it), or bad input
######################################################################

set -euo pipefail

# one reader, one decision point: the gate that refuses a commit decides open or shut here too
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$SCRIPT_DIR/output.sh"
source "$SCRIPT_DIR/git.commit.operations.sh"
set_meter_scope commit

# the epoch seconds of an iso utc time: gnu `date -d` first, then bsd `date -j -f`; non-zero when neither parses
as_epoch_seconds() {
  date -u -d "$1" +%s 2>/dev/null && return 0
  date -j -u -f '%Y-%m-%dT%H:%M:%SZ' "$1" +%s 2>/dev/null
}

UNTIL=""
EVERY=60

while [[ $# -gt 0 ]]; do
  case $1 in
    --until) UNTIL="$2"; shift 2 ;;
    --every) EVERY="$2"; shift 2 ;;
    --skill|--role|--repo) shift 2 ;;
    --help|-h) sed -n '2,19p' "$0"; exit 0 ;;
    *) emit_both "✋ ConstraintError: unknown arg $1 (see --help)"; exit 2 ;;
  esac
done

# reject absent deadline
if [[ -z "$UNTIL" ]]; then
  emit_both "✋ ConstraintError: --until <iso utc time> is required
   fix: rhx git.commit.uses.await --until 2026-11-18T02:30:00Z"
  exit 2
fi

# reject an interval that is not a whole count of seconds, or is zero (a busy loop of meter reads)
if [[ ! "$EVERY" =~ ^[0-9]+$ ]] || (( EVERY < 1 )); then
  emit_both "✋ ConstraintError: --every must be a whole count of seconds, 1 or more, got '$EVERY'

🥥 did you know?
   ├─ --every takes the seconds between reads, 1 or more
   └─ rhx git.commit.uses.await --until <YYYY-MM-DDTHH:MM:SSZ> --every 120"
  exit 2
fi

# reject a deadline that is not one iso utc form, or does not parse: gnu date alone would accept
# relative and local forms that bsd date refuses, so the shape is checked first, the same on both
if [[ ! "$UNTIL" =~ ^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}Z$ ]] || ! DEADLINE=$(as_epoch_seconds "$UNTIL"); then
  emit_both "✋ ConstraintError: --until must be an iso utc time, got '$UNTIL'

🥥 did you know?
   ├─ --until takes an iso utc time that ends in Z
   └─ rhx git.commit.uses.await --until <YYYY-MM-DDTHH:MM:SSZ>"
  exit 2
fi

# poll the gate's reader until open or past the deadline
while true; do
  # 0 = open; 2 = shut (blocked, or a damaged file the gate fails closed on); any other = the reader broke
  BLOCK_STATUS=0
  check_global_blocker || BLOCK_STATUS=$?
  if (( BLOCK_STATUS == 0 )); then
    echo "🐢 switch open at $(date -u +%Y-%m-%dT%H:%M:%SZ)"
    exit 0
  fi
  if (( BLOCK_STATUS != 2 )); then
    emit_both "💥 MalfunctionError: the global blocker read failed (status $BLOCK_STATUS); whether the switch is open is unknown"
    exit 1
  fi
  if (( $(date -u +%s) >= DEADLINE )); then
    emit_both "✋ ConstraintError: global commit switch still shut at the deadline $UNTIL
   └─ why: $GLOBAL_BLOCK_REASON ($GLOBAL_METER_FILE_SHOWN)"
    exit 2
  fi
  # never sleep past the deadline: the last read lands on it, so a shut switch is reported on time
  LEFT=$(( DEADLINE - $(date -u +%s) ))
  NAP=$(( EVERY < LEFT ? EVERY : LEFT ))
  (( NAP < 1 )) && NAP=1
  echo "💤 shut ($GLOBAL_BLOCK_REASON) at $(date -u +%H:%M:%SZ); next read in ${NAP}s"
  sleep "$NAP"
done
