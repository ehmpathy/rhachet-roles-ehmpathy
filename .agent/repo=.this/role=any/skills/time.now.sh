#!/usr/bin/env bash
######################################################################
# .what = print the current wall-clock time in a named timezone
#
# .why  = a human may gate work on a local hour ("after [time] chicago");
#         a clone needs one paved read of the clock to honor that gate
#
# usage:
#   time.now.sh --tz America/Chicago
#   time.now.sh --tz America/Chicago --after <HH:MM>          # exit 0 if that hour has passed there, else exit 2
#   time.now.sh --tz America/Chicago --after <HH:MM> --wait   # block until that hour there, then exit 0
#
# .note = the hour compare is within one day; a gate already passed today returns at once
#
# guarantee:
#   - read only; changes naught
#   - exit 0 = printed (and, with --after, the hour has passed)
#   - exit 2 = bad input, or --after not yet reached
######################################################################
set -euo pipefail

# .what = print a refusal on both streams, then exit 2
fail() {
  echo "✋ ConstraintError: $1"
  echo "✋ ConstraintError: $1" >&2
  exit 2
}

TZ_NAME=""
AFTER=""
WAIT="false"
USAGE="usage: time.now.sh --tz <iana zone> [--after HH:MM [--wait]]"
while [[ $# -gt 0 ]]; do
  case "$1" in
    # rhx passes its own dispatch args through; skip them
    --skill|--repo|--role) shift 2 ;;
    --tz) TZ_NAME="${2:-}"; shift 2 ;;
    --after) AFTER="${2:-}"; shift 2 ;;
    --wait) WAIT="true"; shift ;;
    --help|-h)
      echo "$USAGE"
      exit 0
      ;;
    *) fail "unknown argument: $1; $USAGE" ;;
  esac
done

# --wait needs a gate to wait for
[[ "$WAIT" == "false" || -n "$AFTER" ]] || fail "--wait needs --after HH:MM"

# reject an absent zone
[[ -n "$TZ_NAME" ]] || fail "--tz is required (e.g. --tz America/Chicago)"

# reject an unknown zone, since date silently falls back to utc
[[ -e "/usr/share/zoneinfo/$TZ_NAME" ]] || fail "unknown timezone: $TZ_NAME"

# reject a malformed gate
[[ -z "$AFTER" || "$AFTER" =~ ^([01][0-9]|2[0-3]):[0-5][0-9]$ ]] || fail "--after must be HH:MM (24h), got: $AFTER"

NOW="$(TZ="$TZ_NAME" date '+%Y-%m-%d %H:%M %Z')"
NOW_HM="$(TZ="$TZ_NAME" date '+%H%M')"

echo "🐢 sweet"
echo ""
echo "🐚 time.now --tz $TZ_NAME${AFTER:+ --after $AFTER}"
echo "   ├─ now: $NOW"

# no gate asked: report and stop
if [[ -z "$AFTER" ]]; then
  echo "   └─ done"
  exit 0
fi

AFTER_HM="${AFTER/:/}"

# --wait: sleep a minute at a time until the hour passes, then report once
if [[ "$WAIT" == "true" ]]; then
  until (( 10#$(TZ="$TZ_NAME" date '+%H%M') >= 10#$AFTER_HM )); do sleep 60; done
  echo "   └─ after $AFTER: yes, reached at $(TZ="$TZ_NAME" date '+%H:%M %Z')"
  exit 0
fi

if (( 10#$NOW_HM >= 10#$AFTER_HM )); then
  echo "   └─ after $AFTER: yes"
  exit 0
fi
echo "   └─ after $AFTER: not yet"
exit 2
