#!/usr/bin/env bash
######################################################################
# .what = PreToolUse hook to forbid a raw `pnpm install` (or `pnpm i`)
#
# .why  = a raw pnpm install can stop on a purge prompt, and a retry of it
#         reaches the human's permission modal, where a crew parks until a
#         human answers. git.package.install runs the same install headless,
#         with every purge consented up front, so no crew meets that gate.
#         the refusal stands on every attempt: a retry is refused again.
#
# .how  = reads the Bash command from stdin json, splits it at each
#         `&&`, `||`, `;`, `|`, and newline, and in each part skips env
#         assigns and an `npx` / `corepack` lead, then any pnpm flags before
#         the subcommand. a part whose subcommand is `install` or `i` is refused
#
# usage:
#   configure in .claude/settings.json under hooks.PreToolUse (filter: Bash)
#
# guarantee:
#   ✔ refuses `pnpm install` and `pnpm i`, alone or in a compound, every time (exit 2)
#   ✔ names git.package.install as the fix; names set.package.install when the
#     install names a package
#   ✔ passes every other command, `rhx git.package.install` and `pnpm run` included
#   ✔ fails closed: a crash blocks (exit 2), never permits
######################################################################

set -euo pipefail

# fail closed on a crash: claude code reads any PreToolUse exit but 2 as a permit
trap '' PIPE
trap 'hook_exit=$?; if [[ $hook_exit -ne 0 && $hook_exit -ne 2 ]]; then hook_crash="💥 MalfunctionError: ${0##*/} crashed (exit $hook_exit); the tool call stays blocked — retry once; if it recurs, report the defect to the ehmpathy mechanic role repo"; printf "%s\n" "$hook_crash" || true; printf "%s\n" "$hook_crash" >&2 || true; exit 2; fi' EXIT

# read the payload claude code passes on stdin
STDIN_INPUT=$(cat)
if [[ -z "$STDIN_INPUT" ]]; then
  echo "✋ ConstraintError: PreToolUse hook received no input via stdin" >&2
  exit 2
fi

# the Bash command; a payload with none passes
COMMAND=$(printf '%s' "$STDIN_INPUT" | jq -r '.tool_input.command // empty' 2>/dev/null || echo "")
[[ -z "$COMMAND" ]] && exit 0

# pnpm flags that take a value, so the value is never read as the subcommand
PNPM_VALUE_FLAGS=" -C --dir --filter -F --workspace-root-dir --config --reporter --loglevel "

# .what = the verdict for one part of a compound: "install", "install-pkg", or "pass"
# .why  = `pnpm install` and `pnpm i` are the raw installs; one that names a package adds it
get_part_verdict() {
  local part="$1"
  local -a words
  read -r -a words <<< "$part" || true
  local n=${#words[@]} idx=0

  # skip env assigns (CI=1 pnpm install) and an npx / corepack lead
  while (( idx < n )) && [[ "${words[idx]}" =~ ^[A-Za-z_][A-Za-z0-9_]*= ]]; do idx=$((idx + 1)); done
  while (( idx < n )) && [[ "${words[idx]}" == "npx" || "${words[idx]}" == "corepack" ]]; do idx=$((idx + 1)); done

  # the head must be pnpm, bare or by path
  (( idx < n )) || { echo "pass"; return 0; }
  [[ "${words[idx]}" == "pnpm" || "${words[idx]}" == */pnpm ]] || { echo "pass"; return 0; }
  idx=$((idx + 1))

  # skip pnpm flags before the subcommand (-r, -C dir, --filter x)
  while (( idx < n )) && [[ "${words[idx]}" == -* ]]; do
    [[ "$PNPM_VALUE_FLAGS" == *" ${words[idx]} "* ]] && idx=$((idx + 1))
    idx=$((idx + 1))
  done
  (( idx < n )) || { echo "pass"; return 0; }
  [[ "${words[idx]}" == "install" || "${words[idx]}" == "i" ]] || { echo "pass"; return 0; }
  idx=$((idx + 1))

  # a positional word after the subcommand names a package to add
  while (( idx < n )); do
    [[ "${words[idx]}" != -* ]] && { echo "install-pkg"; return 0; }
    idx=$((idx + 1))
  done
  echo "install"
}

# split the compound at each separator, one part per line
PARTS="$COMMAND"
PARTS="${PARTS//&&/$'\n'}"
PARTS="${PARTS//||/$'\n'}"
PARTS="${PARTS//;/$'\n'}"
PARTS="${PARTS//|/$'\n'}"

# find the first raw install, if any
BLOCKED_PART=""
BLOCKED_VERDICT=""
while IFS= read -r part; do
  verdict=$(get_part_verdict "$part")
  [[ "$verdict" == "pass" ]] && continue
  BLOCKED_PART=$(echo "$part" | sed -E 's/^[[:space:]]+//; s/[[:space:]]+$//')
  BLOCKED_VERDICT="$verdict"
  break
done <<< "$PARTS"

# no raw install: pass
[[ -z "$BLOCKED_PART" ]] && exit 0

# refuse, and name the fix
{
  echo "✋ ConstraintError: a raw pnpm install is forbidden; run git.package.install"
  echo "   ├─ blocked: $BLOCKED_PART"
  echo "   ├─ why: a raw install can stop on a purge prompt or a permission modal, and park the crew;"
  echo "   │       a retry of it is refused again"
  if [[ "$BLOCKED_VERDICT" == "install-pkg" ]]; then
    echo "   ├─ fix: to add a package, run"
    echo "   │  └─ rhx set.package.install --package <name> --at <version> --for prod --reason '<why>'"
    echo "   └─ or, to install the tree as it is declared"
  else
    echo "   └─ fix: install headless, with each purge consented up front"
  fi
  echo "      ├─ rhx git.package.install --mode plan                                    # see what would run"
  echo "      ├─ rhx git.package.install --mode apply                                   # the tree as its lock says"
  echo "      ├─ rhx git.package.install --mode apply --lock refresh                    # a lock behind package.json"
  echo "      └─ rhx git.package.install --mode apply --lock refresh --store tree --birth  # a fresh tree's first install"
} >&2
exit 2
