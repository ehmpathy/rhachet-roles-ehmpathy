#!/usr/bin/env bash
######################################################################
# .what = Stop hook: nudge the clone to repair a local patch that no
#         longer applies, via `rhx git.package.patch get`
#
# .why  = an upgrade past a patched version lands (the patch tolerance
#         keys keep pnpm install from a fail), so the patch quietly drops;
#         the stop is the moment to name it, with the command that repairs it
#
# guarantee:
#   ✔ never blocks the stop: always exits 0
#   ✔ silent in a repo with no patch, and when every patch applies
#   ✔ a skill that will not load is named, never a crash
######################################################################

set -uo pipefail

HOOK_DIR="${BASH_SOURCE[0]%/*}"
[[ "$HOOK_DIR" == "${BASH_SOURCE[0]}" ]] && HOOK_DIR="."
# the role dir, resolved, so a fault names a real path, never a `../../` walk
PKG_DIR="$(cd -P "$HOOK_DIR/../.." 2>/dev/null && pwd)" || PKG_DIR="$HOOK_DIR/../.."
GET_SH="$PKG_DIR/skills/git.package.patch/git.package.patch.get.sh"

# .note = a hook never fails the stop: an absent skill is named, then exit 0
[[ -f "$GET_SH" ]] || {
  ABSENT="🐢 bummer dude...

🐚 stop.git-package-patch
   └─ 💥 MalfunctionError: could not find $GET_SH; local patches go unchecked

🥥 did you know?
   └─ ask your human to run rhx init at the repo root, in their own shell"
  printf '%s\n' "$ABSENT"
  printf '%s\n' "$ABSENT" >&2
  exit 0
}

bash "$GET_SH" --when hook.onStop </dev/null
exit 0
