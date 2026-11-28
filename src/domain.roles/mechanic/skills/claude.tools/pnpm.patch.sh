#!/usr/bin/env bash
######################################################################
# .what = open and commit a pnpm patch of one dependency, with no tty
#
# .why  = the standard cure for a tool defect (patch → clamp → dispatch
#         upstream) needs `pnpm patch`, which is unpaved and, where peer
#         variants install one version twice, asks a tty which to copy.
#         this builds the same patch file `pnpm patch-commit` writes:
#         copy the installed package, edit the copy, diff it, register it.
#
# usage:
#   rhx pnpm.patch begin  --pkg rhachet@1.54.1   # copy into .temp/pnpm.patch/
#   rhx pnpm.patch commit --pkg rhachet@1.54.1   # write patches/, register, install
#
# guarantee:
#   - edit dir = .temp/pnpm.patch/<pkg>/edit (the pristine copy sits beside it)
#   - begin refuses if a patch is already open for <pkg>
#   - commit writes patches/<pkg>.patch, sets package.json
#     pnpm.patchedDependencies[<pkg>], runs pnpm install
#   - commit refuses an empty diff
#   - exit 0 = done, 1 = malfunction, 2 = bad input
######################################################################
set -euo pipefail

# the shared claude.tools lib: emit_to_both_streams, one home for a refusal on both streams
SKILL_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$SKILL_DIR/output.sh"

VERB=""
PKG=""
while [[ $# -gt 0 ]]; do
  case "$1" in
    --pkg) PKG="${2:-}"; shift 2 ;;
    --skill|--role|--repo) shift 2 ;;
    --help|-h) sed -n '2,22p' "$0"; exit 0 ;;
    begin|commit) VERB="$1"; shift ;;
    *) echo "✋ ConstraintError: unknown arg $1 (see --help)" | emit_to_both_streams; exit 2 ;;
  esac
done

# reject absent input
if [[ -z "$VERB" || -z "$PKG" || "$PKG" != *@* ]]; then
  echo "✋ ConstraintError: need a verb (begin|commit) and --pkg <name@version>" | emit_to_both_streams
  echo "   └─ e.g. rhx pnpm.patch begin --pkg rhachet@1.54.1" | emit_to_both_streams
  exit 2
fi

# derive names and dirs; outside a git repo there is no root to patch under
if ! REPO_ROOT="$(git rev-parse --show-toplevel 2>/dev/null)"; then
  echo "✋ ConstraintError: run pnpm.patch inside a git repo; the patch dir sits under its root" | emit_to_both_streams
  exit 2
fi
NAME="${PKG%@*}"
VERSION="${PKG##*@}"
SLUG="$(printf '%s' "$PKG" | tr '/@' '++')"
BASE="$REPO_ROOT/.temp/pnpm.patch/$SLUG"

# begin: copy the installed package twice, pristine and edit
if [[ "$VERB" == "begin" ]]; then
  if [[ -d "$BASE" ]]; then
    echo "✋ ConstraintError: a patch is already open at ${BASE#"$REPO_ROOT"/}" | emit_to_both_streams
    echo "   └─ commit it: rhx pnpm.patch commit --pkg $PKG" | emit_to_both_streams
    exit 2
  fi
  # copy the dir node_modules/<name> points at, so a prior patch rides into the edit
  SOURCE="$(realpath "$REPO_ROOT/node_modules/$NAME" || true)"
  STORE_NAME="$(printf '%s' "$NAME" | tr '/' '+')"
  if [[ -z "$SOURCE" || "$SOURCE" != *"/${STORE_NAME}@${VERSION}"* ]]; then
    echo "✋ ConstraintError: node_modules/$NAME does not point at $PKG" | emit_to_both_streams
    echo "   └─ see what is: pnpm why $NAME" | emit_to_both_streams
    exit 2
  fi
  mkdir -p "$BASE"
  cp -rL "$SOURCE" "$BASE/orig"
  cp -rL "$SOURCE" "$BASE/edit"

  # orig must be pristine: reverse a patch already registered, so commit diffs the whole change
  PATCH_PRIOR="$REPO_ROOT/patches/$(printf '%s' "$PKG" | tr '/' '+').patch"
  #   .note = git's env var (a library name) stops its search for this repo above .temp/;
  #     inside a repo, `git apply` reads paths from its root and silently skips the copy's files
  if [[ -f "$PATCH_PRIOR" ]]; then
    (cd "$BASE/orig" \
      && GIT_CEILING_DIRECTORIES="$BASE" git apply -R "$PATCH_PRIOR" \
      && GIT_CEILING_DIRECTORIES="$BASE" git apply --check "$PATCH_PRIOR") || {
      echo "💥 MalfunctionError: could not reverse $PATCH_PRIOR onto the pristine copy" | emit_to_both_streams
      exit 1
    }
  fi
  echo "🐢 patch open"
  echo "   ├─ pkg: $PKG"
  echo "   ├─ from: ${SOURCE#"$REPO_ROOT"/}"
  echo "   └─ edit: ${BASE#"$REPO_ROOT"/}/edit"
  exit 0
fi

# commit: refuse with no open patch
if [[ ! -d "$BASE/edit" ]]; then
  echo "✋ ConstraintError: no open patch at ${BASE#"$REPO_ROOT"/}" | emit_to_both_streams
  echo "   └─ open one: rhx pnpm.patch begin --pkg $PKG" | emit_to_both_streams
  exit 2
fi

# diff the edit against the pristine copy, as package-relative paths
DIFF="$(cd "$BASE" && git diff --no-index --no-color --src-prefix=a/ --dst-prefix=b/ orig edit || true)"
DIFF="$(printf '%s\n' "$DIFF" | sed -e 's#a/orig/#a/#g' -e 's#b/edit/#b/#g')"
if [[ -z "${DIFF//[$'\n ']/}" ]]; then
  echo "✋ ConstraintError: the edit dir has no change" | emit_to_both_streams
  exit 2
fi

# write the patch file and register it
mkdir -p "$REPO_ROOT/patches"
PATCH_REL="patches/$(printf '%s' "$PKG" | tr '/' '+').patch"
printf '%s\n' "$DIFF" > "$REPO_ROOT/$PATCH_REL"
node -e '
  const fs = require("fs");
  const [file, pkg, rel] = process.argv.slice(1);
  const json = JSON.parse(fs.readFileSync(file, "utf8"));
  json.pnpm = json.pnpm ?? {};
  json.pnpm.patchedDependencies = { ...(json.pnpm.patchedDependencies ?? {}), [pkg]: rel };
  fs.writeFileSync(file, JSON.stringify(json, null, 2) + "\n");
' "$REPO_ROOT/package.json" "$PKG" "$PATCH_REL"

# apply it to node_modules; the new patch changes patchedDependencies, so the lockfile must update (a frozen install, the default under CI=true, refuses that)
if ! (cd "$REPO_ROOT" && pnpm install --no-frozen-lockfile); then
  echo "💥 MalfunctionError: pnpm install failed; the patch is written and registered, not yet applied" | emit_to_both_streams
  echo "   ├─ file: $PATCH_REL" | emit_to_both_streams
  echo "   └─ fix the install error above, then rerun: pnpm install --no-frozen-lockfile" | emit_to_both_streams
  exit 1
fi
rm -rf "$BASE"
echo "🐢 patch committed"
echo "   ├─ pkg: $PKG"
echo "   ├─ file: $PATCH_REL"
echo "   └─ registered: package.json pnpm.patchedDependencies"
