#!/usr/bin/env bash
######################################################################
# .what = install a tree's packages via pnpm, headless, plan by default
#
# .why  = the one paved way a clone installs packages on a shared machine:
#         - pnpm never meets a tty, so no prompt can hang or abort a clone
#         - a tree may own its pnpm store (.temp/pnpm.store): write isolation
#         - a purge of a live node_modules needs consent, given up front
#         - lifecycle hooks run only at a tree's birth
#
# usage:
#   rhx git.package.install                                  # plan (default)
#   rhx git.package.install --mode apply                     # install, lock frozen
#   rhx git.package.install --mode rehearse                  # real install, in a hardlink copy
#   rhx git.package.install --mode apply --lock refresh      # refresh pnpm-lock.yaml
#   rhx git.package.install --mode apply --store tree --purge allow
#   rhx git.package.install --mode apply --scripts on        # fresh tree only (alias --birth)
#   rhx git.package.install --help
#
# guarantee:
#   - pnpm runs only as `pnpm install --ignore-scripts` (save at birth), stdin /dev/null
#   - a predicted purge of a live node_modules is refused without --purge allow
#   - the purge confirm is off (npm_config_, pnpm_config_, --config.) only under --purge allow
#   - --force is a pass-through to pnpm; it never stands in for --purge allow
#   - rehearse runs in a hardlink copy and detects any write to the real tree; it then refuses, loud
#   - one apply or rehearse per tree at a time; a second, while the first lives, is refused
#   - each declared patch reads back via `git apply -R --check`, else loud
#   - ✋ ConstraintError exits 2; 💥 MalfunctionError exits 1; refusals ride stdout + stderr
######################################################################
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# the render lib; a load fault renders a qualified header, never a raw bash abort
if ! source "$SCRIPT_DIR/output.sh"; then
  LIB_FAULT="💥 MalfunctionError: git.package.install could not load its render lib
   ├─ lib: $SCRIPT_DIR/output.sh
   └─ fix: ask the human to reinstall the mechanic role, then retry"
  echo "$LIB_FAULT"
  echo "$LIB_FAULT" >&2
  exit 1
fi

SKILL="git.package.install"

# flags, with their defaults
MODE="plan"
LOCK="frozen"
STORE="kept"
PURGE="none"
SCRIPTS="off"
SCRIPTS_FLAG="--scripts on"
FORCE="false"

# the raw --purge and --scripts values, checked against their closed sets once all flags are read
PURGE_GIVEN=""
SCRIPTS_GIVEN=""

# the pnpm binary; a test injects a stub here
PNPM_BIN="${GIT_PACKAGE_INSTALL_PNPM:-pnpm}"

######################################################################
# help
######################################################################
print_help() {
  cat <<'EOF'
🐢 git.package.install — install this tree's packages via pnpm, headless

usage:
  rhx git.package.install [--mode plan|rehearse|apply] [--lock frozen|refresh]
                          [--store kept|tree] [--purge allow]
                          [--scripts on | --birth] [--force]

inputs:
  --mode     plan (default) shows what would run · rehearse runs it in a hardlink
             copy under .temp/ and proves the real tree untouched · apply runs it
  --lock     frozen (default) = --frozen-lockfile · refresh = --no-frozen-lockfile
  --store    kept (default) = the pnpm store node_modules links today (a fresh
             tree takes pnpm's default) · tree = .temp/pnpm.store, owned by this tree
  --purge    allow = consent to a purge of a live node_modules (a pnpm store move,
             a pnpm major move, a node-linker move, a virtual store dir move,
             an unreadable .modules.yaml)
  --scripts  on = run package lifecycle hooks; a fresh tree only. --birth is an alias
  --force    a pass-through to `pnpm install --force`; it grants no consent

examples:
  rhx git.package.install                                   # plan
  rhx git.package.install --mode apply                      # a live tree, lock frozen
  rhx git.package.install --mode apply --store tree --birth # a fresh tree, its own store
  rhx git.package.install --mode apply --lock refresh       # a lock behind package.json
  rhx git.package.install --mode apply --store tree --purge allow
EOF
}

######################################################################
# refusals
######################################################################

# open a refusal or malfunction render on both streams, so stderr carries it too
print_refusal_head() {
  OUTPUT_STREAM="both"
  print_turtle_header "bummer dude..."
  print_tree_start "$SKILL"
}

# refuse a bad flag: o15 shape
refuse_constraint() {
  local message="$1"
  local fix="$2"
  print_refusal_head
  print_constraint "$message"
  print_nested "fix: $fix" "true" "true"
  exit 2
}

# print the why + fix children of a last-branch refusal
# usage: print_refusal_body "<why or empty>" "<fix text>" "<command or empty>"
print_refusal_body() {
  local why="$1"
  local fix="$2"
  local command="$3"
  [[ -n "$why" ]] && print_nested "why: $why" "true" "false"
  print_nested "fix: $fix" "true" "true"
  [[ -n "$command" ]] && print_nested_deep "$command" "true" "true"
  return 0
}

######################################################################
# parse args
######################################################################
# refuse a value flag that came with no value
need_value() {
  local flag="$1"
  local count="$2"
  if [[ "$count" -lt 2 ]]; then
    refuse_constraint "$flag needs a value" "rhx $SKILL --help"
  fi
}

# read the flags into MODE, LOCK, STORE, PURGE, SCRIPTS, FORCE; refuse any value outside its set
parse_args() {
  while [[ $# -gt 0 ]]; do
    case "$1" in
      --mode)
        need_value "$1" "$#"
        MODE="$2"
        shift 2
        ;;
      --lock)
        need_value "$1" "$#"
        LOCK="$2"
        shift 2
        ;;
      --store)
        need_value "$1" "$#"
        STORE="$2"
        shift 2
        ;;
      --purge)
        need_value "$1" "$#"
        PURGE_GIVEN="$2"
        shift 2
        ;;
      --scripts)
        need_value "$1" "$#"
        SCRIPTS_GIVEN="$2"
        shift 2
        ;;
      --birth)
        SCRIPTS="on"
        SCRIPTS_FLAG="--birth"
        shift
        ;;
      --force)
        FORCE="true"
        shift
        ;;
      --help|-h)
        print_help
        exit 0
        ;;
      --repo|--role|--skill)
        # rhachet passthrough
        need_value "$1" "$#"
        shift 2
        ;;
      *)
        refuse_constraint "unknown argument: $1" "rhx $SKILL --help"
        ;;
    esac
  done

  # a valid --purge or --scripts value sets its flag; an invalid one is refused below
  [[ "$PURGE_GIVEN" == "allow" ]] && PURGE="allow"
  [[ "$SCRIPTS_GIVEN" == "on" ]] && SCRIPTS="on"

  # each flag value comes from a closed set; each fix is the caller's own command, one value swapped
  [[ "$MODE" =~ ^(plan|rehearse|apply)$ ]] ||
    refuse_constraint "--mode must be plan, rehearse, or apply, got: $MODE" "$(get_retry_command "apply")"
  [[ "$LOCK" =~ ^(frozen|refresh)$ ]] ||
    refuse_constraint "--lock must be frozen or refresh, got: $LOCK" "$(LOCK="refresh" && get_retry_command "$MODE")"
  [[ "$STORE" =~ ^(kept|tree)$ ]] ||
    refuse_constraint "--store must be kept or tree, got: $STORE" "$(STORE="tree" && get_retry_command "$MODE")"
  [[ -z "$PURGE_GIVEN" || "$PURGE_GIVEN" == "allow" ]] ||
    refuse_constraint "--purge must be allow, got: $PURGE_GIVEN" "$(PURGE="allow" && get_retry_command "$MODE")"
  [[ -z "$SCRIPTS_GIVEN" || "$SCRIPTS_GIVEN" == "on" ]] ||
    refuse_constraint "--scripts must be on, got: $SCRIPTS_GIVEN" "$(SCRIPTS="on" && get_retry_command "$MODE")"
  return 0
}

######################################################################
# transformers
######################################################################

# read one top-level scalar key from a yaml file (.modules.yaml, pnpm-workspace.yaml)
# .note = pnpm >= 10.3x writes .modules.yaml as json, which is yaml too; a file that opens
#         with `{` reads via jq, any other via the line form
get_yaml_key() {
  local file="$1"
  local key="$2"
  if [[ "$(awk 'NF { print substr($1, 1, 1); exit }' "$file")" == "{" ]]; then
    jq -r --arg k "$key" \
      '.[$k] // empty | select(type != "object" and type != "array")' \
      "$file" 2>/dev/null
    return 0
  fi
  awk -v k="$key" '
    index($0, k ":") == 1 {
      v = substr($0, length(k) + 2)
      sub(/^[ \t]+/, "", v); sub(/[ \t]+$/, "", v)
      gsub(/^["\047]|["\047]$/, "", v)
      print v; exit
    }' "$file"
}

# read one top-level block-form map from a yaml file as `<key>\t<value>` lines, quotes and comments cut (pnpm-workspace.yaml)
# .note = a flow form (`key: {a: b}`) yields no lines; is_yaml_key_unread names that case, so a caller can fail closed
get_yaml_map() {
  local file="$1"
  local key="$2"
  awk -v k="$key" '
    $0 ~ "^" k ":[ \t]*(#.*)?$" { inmap = 1; next }
    inmap && /^[^ \t#]/ { inmap = 0 }
    inmap && /^[ \t]+[^ \t#]/ {
      line = $0; sub(/^[ \t]+/, "", line); sub(/[ \t]+#.*$/, "", line); sub(/[ \t]+$/, "", line)
      i = index(line, ": "); if (i == 0) next
      name = substr(line, 1, i - 1); value = substr(line, i + 2)
      gsub(/^["\047]|["\047]$/, "", name); gsub(/^["\047]|["\047]$/, "", value)
      print name "\t" value
    }' "$file"
}

# is a top-level yaml key declared, yet no entry of it reads as a block-form map
is_yaml_key_unread() {
  local file="$1"
  local key="$2"
  [[ -f "$file" ]] || return 1
  awk -v k="$key" '$0 ~ "^" k ":" { found = 1 } END { exit !found }' "$file" || return 1
  [[ -z "$(get_yaml_map "$file" "$key")" ]]
}

# the pnpm store root, with pnpm's own /v<N> suffix cut off
as_store_root() {
  local path="$1"
  if [[ "$path" =~ ^(.*)/v[0-9]+/?$ ]]; then
    echo "${BASH_REMATCH[1]}"
    return 0
  fi
  echo "${path%/}"
}

# is a package linked into node_modules: a non-dot entry, or pnpm's .pnpm dir
# .why = pnpm leaves dot metadata in the node_modules of a tree with no dependencies; naught there to purge
is_node_modules_linked() {
  local dir="$1"
  [[ -d "$dir" ]] || return 1
  [[ -d "$dir/.pnpm" ]] && return 0
  local entry
  for entry in "$dir"/*; do
    [[ -e "$entry" ]] && return 0
  done
  return 1
}

# the last non-blank line of a text
as_last_line() {
  printf '%s\n' "$1" | awk 'NF { line = $0 } END { print line }'
}

# a line with its terminal color codes cut out
# .why = pnpm colors its output when the env forces color (FORCE_COLOR), and a tree render must stay plain
as_plain_line() {
  sed -E $'s/\x1b\\[[0-9;]*m//g'
}

# the last non-blank line of a log file: pnpm's own summary of its run
as_last_log_line() {
  awk 'NF { line = $0 } END { print line }' "$1" | as_plain_line
}

# the sha256 digest of a file, or empty if the file is absent
as_file_digest() {
  [[ -f "$1" ]] || return 0
  sha256sum "$1" | awk '{ print $1 }'
}

# the first ERR_PNPM_* code in a pnpm log, or empty
as_pnpm_error_code() {
  grep -oE 'ERR_PNPM_[A-Z0-9_]+' "$1" | head -n 1 || true
}

# the first pnpm error line in a log, trimmed; else the log's last line
as_pnpm_error_line() {
  local line
  line=$(grep -m 1 -E 'ERR_PNPM_' "$1" | as_plain_line | sed -E 's/^[[:space:]]+//' || true)
  [[ -n "$line" ]] && { echo "$line"; return 0; }
  as_last_log_line "$1"
}

# the package name of a pnpm patchedDependencies key (wave-board@1.0.0 → wave-board, @scope/pkg@1 → @scope/pkg)
as_package_name() {
  local key="$1"
  local name="${key%@*}"
  echo "${name:-$key}"
}

# the scripts leaf: on at a birth, else off; a fresh tree with hooks off is told this is its one chance ([i2])
as_scripts_label() {
  [[ "$SCRIPTS" == "on" ]] && { echo "on (birth)"; return 0; }
  [[ "$TREE" == "fresh" ]] && { echo "off — hooks run only at a tree's birth; to run them, add --birth"; return 0; }
  echo "off"
}

# the purge confirm is off exactly where the caller consented to a purge
as_purge_off() {
  [[ "$PURGE" == "allow" ]] && { echo "true"; return 0; }
  echo "false"
}

# the purge verdict: none, needed (a cause, no consent), consented (a cause and consent), spare (consent, no cause)
as_purge_status() {
  local cause="${PURGE_CAUSE:-}"
  [[ -n "$cause" && "$PURGE" == "allow" ]] && { echo "consented"; return 0; }
  [[ -n "$cause" ]] && { echo "needed"; return 0; }
  [[ "$PURGE" == "allow" ]] && { echo "spare"; return 0; }
  echo "none"
}

# the header of a finished apply: a birth, a purge, or a plain relink
as_apply_vibe() {
  [[ "$TREE" == "fresh" ]] && { echo "cowabunga!"; return 0; }
  [[ -n "$PURGE_CAUSE" ]] && { echo "shell yeah!"; return 0; }
  echo "righteous!"
}

# the lock leaf of a refresh: whether pnpm rewrote pnpm-lock.yaml
as_lock_note() {
  [[ "$1" == "$2" ]] && { echo "unchanged"; return 0; }
  echo "changed — stage it with the package.json edit"
}

# the pnpm call as a human reads it: argv, then how it ran
as_pnpm_shown() {
  local how="$1"
  echo "pnpm ${PNPM_ARGS[*]} ($how)"
}

# the kind of a pnpm fault: a stale lock, a purge pnpm asked for with no consent, or other
as_pnpm_fault_kind() {
  local code="$1"
  [[ "$code" == "ERR_PNPM_OUTDATED_LOCKFILE" || "$code" == "ERR_PNPM_LOCKFILE_CONFIG_MISMATCH" ]] && { echo "stale-lock"; return 0; }
  [[ "$code" == ERR_PNPM_ABORTED_REMOVE_MODULES_DIR* && "$PURGE" != "allow" ]] && { echo "purge-unconsented"; return 0; }
  echo "other"
}

# did an apply on a fresh tree fault after pnpm linked part of node_modules
is_birth_left_partial() {
  [[ "$MODE" == "apply" && "$TREE" == "fresh" ]] || return 1
  is_node_modules_linked "$ROOT/node_modules"
}

# lifecycle hooks may run: they are off, or the tree is at its birth ([i2]); an unreadable tree is live, never fresh
is_scripts_allowed() {
  [[ "$SCRIPTS" == "off" || "$TREE" == "fresh" ]]
}

# one id per call: the utc clock names it, the pid keeps two calls in one second apart
as_run_id() {
  echo "$(date -u +%Y%m%dT%H%M%SZ).$$"
}

# a dir pnpm resolves against a base, as an absolute path
as_absolute_dir() {
  local base="$1"
  local dir="${2%/}"
  [[ "$dir" == /* ]] && { echo "$dir"; return 0; }
  echo "$base/$dir"
}

# the major version of a pnpm version or a packageManager value (pnpm@10.24.0 → 10)
as_major_version() {
  local value="${1#pnpm@}"
  echo "${value%%.*}"
}

# one pnpm config value this tree sets: .npmrc (kebab key), then pnpm-workspace.yaml (camel key), else empty
get_pnpm_config() {
  local root="$1"
  local npmrc_key="$2"
  local yaml_key="$3"
  local found=""
  if [[ -f "$root/.npmrc" ]]; then
    found=$(awk -F= -v k="$npmrc_key" '{ key=$1; gsub(/[ \t]/, "", key) } key == k { v=$2; gsub(/[ \t]/, "", v); print v; exit }' "$root/.npmrc")
  fi
  if [[ -z "$found" && -f "$root/pnpm-workspace.yaml" ]]; then
    found=$(get_yaml_key "$root/pnpm-workspace.yaml" "$yaml_key")
  fi
  echo "$found"
}

# the node-linker this tree asks for, else pnpm's default
get_node_linker_target() {
  local found
  found=$(get_pnpm_config "$1" "node-linker" "nodeLinker")
  echo "${found:-isolated}"
}

# the virtual store dir this tree asks for, absolute, else pnpm's default
# .why = pnpm resolves the config against the tree root, and relinks node_modules from scratch when it moves
get_virtual_store_target() {
  local found
  found=$(get_pnpm_config "$1" "virtual-store-dir" "virtualStoreDir")
  as_absolute_dir "$1" "${found:-node_modules/.pnpm}"
}

######################################################################
# read the tree
######################################################################
# refuse a cwd outside a git tree, or a tree with no package.json; sets ROOT
# .why = every later read keys on the tree root, so a wrong root refuses before any read
guard_tree_root() {
  # stdout alone is the root; git's stderr is read only on a fault, so a warn never joins the path
  local git_err
  if ! ROOT=$(git rev-parse --show-toplevel 2>/dev/null); then
    git_err=$(git rev-parse --show-toplevel 2>&1 >/dev/null) || true
    refuse_constraint "not inside a git repo ($git_err)" "cd into the tree to install, then rhx $SKILL"
  fi
  [[ -f "$ROOT/package.json" ]] ||
    refuse_constraint "no package.json at the tree root ($ROOT)" "cd into a tree with a package.json, then rhx $SKILL"
  return 0
}

# the packageManager pin package.json declares, or pnpm where none; a jq fault exits nonzero with jq's words
get_package_manager() {
  local root="$1"
  jq -r '.packageManager // "pnpm"' "$root/package.json" 2>&1
}

# the patches a tree declares, one `<key>\t<patch>` per line, from package.json#pnpm and pnpm-workspace.yaml;
# a jq fault exits nonzero with jq's words
# .why = pnpm reads patchedDependencies from both; a patch declared in one the verb skips would read as none ([i5])
get_patched_dependencies() {
  local root="$1"
  local from_json
  from_json=$(jq -r '(.pnpm.patchedDependencies // {}) | to_entries[] | "\(.key)\t\(.value)"' "$root/package.json" 2>&1) ||
    { echo "$from_json"; return 1; }
  [[ -n "$from_json" ]] && echo "$from_json"
  [[ -f "$root/pnpm-workspace.yaml" ]] || return 0
  get_yaml_map "$root/pnpm-workspace.yaml" "patchedDependencies"
}

# refuse a tree the verb cannot install frozen: one locked by another package manager, or one with no lock
# .why = pnpm faults on either with a code a retry cannot change; a refresh in an npm tree would birth a second lock
guard_lock() {
  [[ -f "$ROOT/pnpm-lock.yaml" ]] && return 0

  # another package manager locks this tree: the verb is not its installer, under any --lock
  local alien
  alien=$(get_alien_lock "$ROOT")
  if [[ -n "$alien" ]]; then
    print_refusal_head
    print_constraint "this tree is locked by $alien, not pnpm"
    print_refusal_body "the verb installs pnpm trees only; a pnpm install here would birth a second lock" \
      "$(get_alien_install_fix "$alien")" "$(get_alien_install_command "$alien")"
    exit 2
  fi

  # no lock at all: a refresh births one; frozen has naught to read
  [[ "$LOCK" == "refresh" ]] && return 0
  print_refusal_head
  print_constraint "pnpm-lock.yaml is absent; a frozen install needs one"
  print_refusal_body "" "refresh the lock; once an apply writes it, stage it with package.json" "$(get_lock_refresh_command "$MODE")"
  exit 2
}

# the fix label for a tree another package manager owns: npm ci is paved; yarn and bun have no
# paved verb, so their command goes to the human as an ask (rule.forbid.unpaved-commands-in-hints)
get_alien_install_fix() {
  local alien="$1"
  [[ "$alien" == "package-lock.json" ]] && { echo "install it with npm, which owns $alien"; return 0; }
  echo "ask your human to install it with the package manager that owns $alien; no rhx verb runs it"
}

# the frozen install of the package manager that owns a lock file
get_alien_install_command() {
  local alien="$1"
  [[ "$alien" == "yarn.lock" ]] && { echo "yarn install --frozen-lockfile"; return 0; }
  [[ "$alien" == bun.lock* ]] && { echo "bun install --frozen-lockfile"; return 0; }
  echo "npm ci"
}

# the lock file of another package manager at a root, or empty
get_alien_lock() {
  local root="$1"
  local name
  for name in package-lock.json npm-shrinkwrap.json yarn.lock bun.lockb bun.lock; do
    [[ -f "$root/$name" ]] && { echo "$name"; return 0; }
  done
  return 0
}

# refuse a pnpm absent from PATH (o16), or one that cannot name its version; sets PNPM_VERSION
# .why = the version gates the major-move purge predicate, so a silent blank would skip it
guard_pnpm() {
  if ! command -v "$PNPM_BIN" >/dev/null 2>&1; then
    # the pin names the pnpm to install; a jq fault is named in the hint, never hidden
    local pin
    pin=$(get_package_manager "$ROOT") ||
      pin="pnpm (jq could not read packageManager: $(as_last_line "$pin"))"
    print_refusal_head
    print_constraint "pnpm is required but not on PATH"
    print_refusal_body "" "ask the human to install $pin, then retry" "$(get_retry_command "$MODE")"
    exit 2
  fi
  # the version comes from stdout alone; a notice pnpm prints to stderr is no answer
  local answer
  answer=$(COREPACK_ENABLE_DOWNLOAD_PROMPT=0 "$PNPM_BIN" --version </dev/null 2>/dev/null || true)
  PNPM_VERSION=$(as_last_line "$answer")
  [[ "$PNPM_VERSION" =~ ^[0-9]+\. ]] && return 0
  local complaint
  complaint=$(COREPACK_ENABLE_DOWNLOAD_PROMPT=0 "$PNPM_BIN" --version </dev/null 2>&1 >/dev/null || true)
  print_refusal_head
  print_malfunction "pnpm --version did not answer with a version, got: ${PNPM_VERSION:-naught}"
  print_nested "pnpm stderr: $(as_last_line "${complaint:-none}")" "true" "false"
  print_refusal_body "" "ask the human to repair the pnpm at $PNPM_BIN, then retry" "$(get_retry_command "$MODE")"
  exit 1
}

# read what node_modules links today, the pnpm store to target, and the node-linker asked for;
# sets MODULES_YAML, LINKED_STORE, LINKED_PM, LINKED_LINKER, LINKED_VIRTUAL, LINKER_TARGET,
# VIRTUAL_TARGET, TREE, TREE_LABEL, STORE_TARGET, STORE_LABEL
# .why = predict_purge compares these, so it reads no file of its own
read_tree() {
  LINKER_TARGET=$(get_node_linker_target "$ROOT")
  VIRTUAL_TARGET=$(get_virtual_store_target "$ROOT")

  # what node_modules links today: fresh, unreadable, or live
  MODULES_YAML="$ROOT/node_modules/.modules.yaml"
  LINKED_STORE=""
  LINKED_PM=""
  LINKED_LINKER=""
  LINKED_VIRTUAL=""
  TREE="fresh"
  TREE_LABEL="fresh (no node_modules)"
  if [[ -d "$ROOT/node_modules" ]]; then
    TREE_LABEL="fresh (no package linked)"
  fi
  if is_node_modules_linked "$ROOT/node_modules"; then
    TREE="unreadable"
    TREE_LABEL="live (node_modules present, no .modules.yaml)"
  fi
  if [[ -d "$ROOT/node_modules" && -f "$MODULES_YAML" ]]; then
    TREE="live"
    TREE_LABEL="live (node_modules present)"
    LINKED_STORE=$(get_yaml_key "$MODULES_YAML" "storeDir")
    LINKED_PM=$(get_yaml_key "$MODULES_YAML" "packageManager")
    LINKED_LINKER=$(get_yaml_key "$MODULES_YAML" "nodeLinker")
    # pnpm records the virtual store dir against node_modules (`.pnpm`)
    local virtual
    virtual=$(get_yaml_key "$MODULES_YAML" "virtualStoreDir")
    [[ -n "$virtual" ]] && LINKED_VIRTUAL=$(as_absolute_dir "$ROOT/node_modules" "$virtual")
  fi

  # the pnpm store this install targets: tree, else the one linked today, else pnpm's default
  STORE_TARGET=""
  STORE_LABEL="kept → pnpm default (none linked today; --store tree gives the tree its own)"
  if [[ -n "$LINKED_STORE" ]]; then
    STORE_TARGET=$(as_store_root "$LINKED_STORE")
    STORE_LABEL="kept → $LINKED_STORE (linked today)"
  fi
  # a tree that links no store it can name (cleared, or partial after a fault) and owns a pnpm store keeps it:
  # `kept` means the tree's own store, never a silent move to the shared one (F10)
  if [[ -z "$LINKED_STORE" && -d "$ROOT/.temp/pnpm.store" ]]; then
    STORE_TARGET="$ROOT/.temp/pnpm.store"
    STORE_LABEL="kept → $STORE_TARGET (the tree's own, found on disk)"
  fi
  if [[ "$STORE" == "tree" ]]; then
    STORE_TARGET="$ROOT/.temp/pnpm.store"
    STORE_LABEL="tree → $STORE_TARGET"
  fi
}

######################################################################
# predict a purge of a live node_modules ([i1], F9)
######################################################################
# the first purge cause this install would meet, if any; sets PURGE_CAUSE, PURGE_WHY, PURGE_DETAIL
# .why = the consent guard and every render read the one prediction, so they cannot disagree
predict_purge() {
  PURGE_CAUSE=""
  PURGE_WHY=""
  PURGE_DETAIL=""
  [[ "$TREE" == "fresh" ]] && return 0

  # an unreadable node_modules: pnpm relinks it from scratch
  if [[ "$TREE" == "unreadable" ]]; then
    PURGE_CAUSE="this install would purge node_modules"
    PURGE_WHY="node_modules has no .modules.yaml, so pnpm relinks it from scratch"
    return 0
  fi

  # a pnpm store move
  if [[ -n "$STORE_TARGET" && "$(as_store_root "$LINKED_STORE")" != "$STORE_TARGET" ]]; then
    PURGE_CAUSE="a store move would purge node_modules"
    PURGE_WHY="pnpm must remove and relink node_modules to move its store"
    PURGE_DETAIL="linked today: ${LINKED_STORE:-unknown}"
    return 0
  fi

  # a pnpm major move
  local major_linked major_now
  major_linked=$(as_major_version "$LINKED_PM")
  major_now=$(as_major_version "$PNPM_VERSION")
  if [[ -n "$LINKED_PM" && -n "$PNPM_VERSION" && "$major_linked" != "$major_now" ]]; then
    PURGE_CAUSE="this install would purge node_modules"
    PURGE_WHY="pnpm relinks node_modules from scratch when its major version moves"
    PURGE_DETAIL="pnpm: ${LINKED_PM#pnpm@} → $PNPM_VERSION"
    return 0
  fi

  # a node-linker move
  local linker_target="$LINKER_TARGET"
  if [[ -n "$LINKED_LINKER" && "$LINKED_LINKER" != "$linker_target" ]]; then
    PURGE_CAUSE="this install would purge node_modules"
    PURGE_WHY="pnpm relinks node_modules from scratch when its node-linker moves"
    PURGE_DETAIL="node-linker: $LINKED_LINKER → $linker_target"
    return 0
  fi

  # a virtual store dir move
  if [[ -n "$LINKED_VIRTUAL" && "$LINKED_VIRTUAL" != "$VIRTUAL_TARGET" ]]; then
    PURGE_CAUSE="this install would purge node_modules"
    PURGE_WHY="pnpm relinks node_modules from scratch when its virtual store dir moves"
    PURGE_DETAIL="virtual-store-dir: ${LINKED_VIRTUAL#"$ROOT"/} → ${VIRTUAL_TARGET#"$ROOT"/}"
    return 0
  fi
  return 0
}

######################################################################
# compose the pnpm call ([i4])
######################################################################
# the argv of `pnpm install` for a pnpm store dir, a purge-confirm choice, and a scripts choice; sets PNPM_ARGS
# .why = a bash function cannot return an array; an echoed argv would re-split a path with a space
# .note = the purge confirm is set both ways: with no consent it is forced on, so an ambient
#         `confirm-modules-purge=false` (env or .npmrc) cannot silence pnpm's own abort ([i1])
compose_pnpm_args() {
  local store_dir="$1"
  local purge_off="$2"
  local scripts="$3"
  local lock_flag="--frozen-lockfile"
  [[ "$LOCK" == "refresh" ]] && lock_flag="--no-frozen-lockfile"
  PNPM_ARGS=(install "$lock_flag")
  [[ "$scripts" == "off" ]] && PNPM_ARGS+=(--ignore-scripts)
  [[ -n "$store_dir" ]] && PNPM_ARGS+=(--store-dir "$store_dir")
  [[ "$FORCE" == "true" ]] && PNPM_ARGS+=(--force)
  PNPM_ARGS+=("--config.confirmModulesPurge=$(as_purge_confirm "$purge_off")")
  return 0
}

# the value of pnpm's purge confirm: off only where the purge is consented
as_purge_confirm() {
  local purge_off="$1"
  [[ "$purge_off" == "true" ]] && { echo "false"; return 0; }
  echo "true"
}

# the command a human could copy to run this same install again, in a given mode
get_retry_command() {
  local mode="$1"
  local command="rhx $SKILL --mode $mode"
  [[ "$LOCK" == "refresh" ]] && command+=" --lock refresh"
  [[ "$STORE" == "tree" ]] && command+=" --store tree"
  [[ "$(as_purge_status)" != "none" ]] && command+=" --purge allow"
  [[ "$SCRIPTS" == "on" ]] && command+=" $SCRIPTS_FLAG"
  [[ "$FORCE" == "true" ]] && command+=" --force"
  echo "$command"
}

# the retry command with the lock refreshed; the override lives in this subshell alone
get_lock_refresh_command() {
  local mode="$1"
  (LOCK="refresh" && get_retry_command "$mode")
}

# the retry command with the purge consented; the override lives in this subshell alone
get_purge_consent_command() {
  local mode="$1"
  (PURGE="allow" && get_retry_command "$mode")
}

# the command a human could copy to apply this same install
get_apply_command() {
  get_retry_command "apply"
}

# run pnpm headless in a dir, its output into a log; sets PNPM_STATUS
run_pnpm() {
  local cwd="$1"
  local log="$2"
  local purge_off="$3"
  gen_dir "$(dirname "$log")"

  # the env form of the purge confirm, set both ways so an ambient value cannot override it
  local confirm
  confirm=$(as_purge_confirm "$purge_off")

  PNPM_STATUS=0
  # corepack may fetch the pinned pnpm; its download prompt is off, so no prompt can wait on a closed stdin
  (cd "$cwd" && env npm_config_confirm_modules_purge="$confirm" pnpm_config_confirm_modules_purge="$confirm" \
    COREPACK_ENABLE_DOWNLOAD_PROMPT=0 "$PNPM_BIN" "${PNPM_ARGS[@]}" </dev/null) >"$log" 2>&1 ||
    PNPM_STATUS=$?
}

######################################################################
# patches read back ([i5])
######################################################################
# the dir of a patched package: top level for a direct dependency, else its .pnpm dir for a transitive one
# .why = the isolated linker puts only direct dependencies at the top level of node_modules
get_patched_package_dir() {
  local cwd="$1"
  local key="$2"
  local name stem dir vdir
  name=$(as_package_name "$key")
  [[ -d "$cwd/node_modules/$name" ]] && { echo "$cwd/node_modules/$name"; return 0; }

  # the virtual store dir, read against this cwd: the one reader the purge predictor uses, rebased for a copy
  vdir=$(get_virtual_store_target "$cwd")

  # the virtual store names a dir `<name, / as +>@<version>`, with a `_<suffix>` once patched; a key with no version fits any
  stem="${key//\//+}"
  if [[ "$key" == "$name" ]]; then
    for dir in "$vdir/$stem@"*"/node_modules/$name"; do
      [[ -d "$dir" ]] && { echo "$dir"; return 0; }
    done
    return 1
  fi
  for dir in "$vdir/$stem/node_modules/$name" "$vdir/${stem}_"*"/node_modules/$name"; do
    [[ -d "$dir" ]] && { echo "$dir"; return 0; }
  done
  return 1
}

# read back each patch package.json declares; sets PATCH_COUNT, PATCH_FAIL, PATCH_FAIL_CHECK, PATCH_FAIL_WHY
# .why = pnpm applies patches at install; a patch that did not land must be loud ([i5])
check_patches() {
  local cwd="$1"
  PATCH_COUNT=0
  PATCH_FAIL=""
  PATCH_FAIL_CHECK=""
  PATCH_FAIL_WHY=""
  PATCH_FAIL_FIX=""
  local entries
  if ! entries=$(get_patched_dependencies "$cwd"); then
    PATCH_FAIL="package.json"
    PATCH_FAIL_CHECK="jq could not read pnpm.patchedDependencies from package.json"
    PATCH_FAIL_WHY="jq: $(as_last_line "$entries")"
    return 0
  fi

  # a declaration the reader cannot parse fails closed, never reads as none declared
  if is_yaml_key_unread "$cwd/pnpm-workspace.yaml" "patchedDependencies"; then
    PATCH_FAIL="pnpm-workspace.yaml"
    PATCH_FAIL_CHECK="patchedDependencies is declared in a form the verb cannot read; it reads the block form, one patch per line"
    PATCH_FAIL_WHY="an unread patch would pass with no read back"
    PATCH_FAIL_FIX="rewrite patchedDependencies in pnpm-workspace.yaml in block form, one patch per line, then rerun the apply"
    return 0
  fi
  [[ -z "$entries" ]] && return 0
  local key patch name pkgdir realdir git_err
  while IFS=$'\t' read -r key patch; do
    PATCH_COUNT=$((PATCH_COUNT + 1))
    name=$(as_package_name "$key")
    if ! pkgdir=$(get_patched_package_dir "$cwd" "$key"); then
      PATCH_FAIL="$patch"
      PATCH_FAIL_CHECK="node_modules/$name is absent, at the top level and under the virtual store, so the patch has no package to read back against"
      PATCH_FAIL_WHY="pnpm did not install $name"
      return 0
    fi
    realdir=$(cd "$pkgdir" && pwd -P)
    if ! git_err=$(is_patch_landed "$realdir" "$cwd/$patch"); then
      PATCH_FAIL="$patch"
      PATCH_FAIL_CHECK="git apply -R --check failed against node_modules/$name"
      PATCH_FAIL_WHY="git: $(as_last_line "$git_err")"
      return 0
    fi
  done <<<"$entries"
}

# whether a patch has landed in a package dir; on refusal, prints git's reason
# .why = a bare `git apply -R --check` anchors a hunk with no trail context at the end of the
#        file, so a mid-file hunk pnpm applied reads as absent. on that refusal the patch still
#        counts as landed when its reverse fits with no anchor AND the patch itself no longer fits
# .note = GIT_CEILING_DIRECTORIES keeps git out of the outer repo, so the patch reads against the package dir
is_patch_landed() {
  local dir="$1"
  local patch="$2"
  local bound git_err
  bound="$(dirname "$dir")"
  if git_err=$(cd "$dir" && GIT_CEILING_DIRECTORIES="$bound" \
    git apply -R --check "$patch" 2>&1); then
    return 0
  fi
  if (cd "$dir" && GIT_CEILING_DIRECTORIES="$bound" \
    git apply -R --check --unidiff-zero "$patch") >/dev/null 2>&1 &&
    ! (cd "$dir" && GIT_CEILING_DIRECTORIES="$bound" \
      git apply --check --unidiff-zero "$patch") >/dev/null 2>&1; then
    return 0
  fi
  echo "$git_err"
  return 1
}

######################################################################
# pnpm fault → refusal (o7, o12, purge abort)
######################################################################
refuse_pnpm_fault() {
  local log="$1"
  local where="$2"
  local code line
  code=$(as_pnpm_error_code "$log")
  line=$(as_pnpm_error_line "$log")

  print_refusal_head
  print_tree_leaf "mode" "$MODE"
  print_tree_leaf "lock" "$LOCK"
  print_tree_branch "ran$where"
  print_nested "$PNPM_SHOWN" "false" "true"

  local kind
  kind=$(as_pnpm_fault_kind "$code")

  # a stale lock under frozen: the caller refreshes it
  if [[ "$kind" == "stale-lock" ]]; then
    print_constraint "pnpm-lock.yaml does not fit package.json"
    print_nested "pnpm: $line" "true" "false"
    print_refusal_body "" "refresh the lock, then stage it with the package.json edit" \
      "$(get_lock_refresh_command "$MODE")"
    exit 2
  fi

  # pnpm wanted a purge the verb did not predict, and no consent was given
  if [[ "$kind" == "purge-unconsented" ]]; then
    print_constraint "pnpm would purge node_modules"
    print_nested "pnpm: $line" "true" "false"
    print_refusal_body "pnpm asked to remove node_modules; consent is given up front, never at a prompt" \
      "consent to the purge" "$(get_purge_consent_command "$MODE")"
    exit 2
  fi

  # all else: a fault the caller did not cause
  print_malfunction "pnpm install failed (pnpm exit $PNPM_STATUS)"
  print_nested "pnpm: ${line:-no output}" "true" "false"
  print_nested "log: $log" "true" "false"

  # a birth that faulted midway leaves a partial node_modules, which the next run reads as live;
  # with hooks asked, a live tree refuses them ([i2]), so the partial tree is cleared first and the birth runs again
  if is_birth_left_partial && [[ "$SCRIPTS" == "on" ]]; then
    print_rebirth_steps "fix: pnpm left a partial node_modules, and hooks run only at a birth; once the cause clears, clear it, then rerun the birth"
    exit 1
  fi

  # without hooks, the retry consents to relink what this call left
  if is_birth_left_partial; then
    print_refusal_body "" "retry once the cause clears; pnpm left a partial node_modules, so the retry consents to relink it" \
      "$(get_purge_consent_command "$MODE")"
    exit 1
  fi
  print_refusal_body "" "read the log for the cause; a transient one (network, registry) clears on a retry, any other needs its own fix first" "$(get_retry_command "$MODE")"
  exit 1
}

######################################################################
# refusals before pnpm runs ([i1], [i2])
######################################################################
# refuse lifecycle hooks on a tree that is not fresh ([i2])
guard_scripts() {
  is_scripts_allowed && return 0
  print_refusal_head
  print_tree_leaf "mode" "$MODE"
  print_tree_leaf "tree" "$TREE_LABEL"
  print_constraint "lifecycle hooks ($SCRIPTS_FLAG) run only at a tree's birth"
  print_nested "fix: drop $SCRIPTS_FLAG; the apply relinks with hooks off" "true" "false"
  print_nested_deep "$(get_scripts_off_command)" "false" "true"
  print_rebirth_steps "or, to rerun the hooks: clear node_modules, then run the birth"
  exit 2
}

# the two steps that rerun a tree's hooks: clear node_modules, then the birth, one command per line
print_rebirth_steps() {
  local label="$1"
  print_nested "$label" "true" "true"
  print_nested_deep "rhx rmsafe --path $ROOT/node_modules --recursive" "true" "false"
  print_nested_deep "$(get_rebirth_command)" "true" "true"
}

# the birth to run once node_modules is cleared: a fresh tree owes no purge consent
# .note = the store needs no override: `kept` on a cleared tree reads the tree's own pnpm store from disk (read_tree)
get_rebirth_command() {
  (PURGE="none" && PURGE_CAUSE="" && TREE="fresh" && SCRIPTS="on" && get_retry_command "apply")
}

# the apply command with hooks off; every other flag the caller typed carries over
get_scripts_off_command() {
  (SCRIPTS="off" && get_retry_command "apply")
}

# make a dir the verb writes into; a fault renders a malfunction, never a raw exit
gen_dir() {
  local dir="$1"
  local err
  err=$(mkdir -p "$dir" 2>&1) && return 0
  print_refusal_head
  print_tree_leaf "mode" "$MODE"
  print_malfunction "the verb could not make a dir it writes into"
  print_nested "dir: $dir" "true" "false"
  print_nested "why: $(as_last_line "$err")" "true" "false"
  print_refusal_body "" "clear the cause mkdir names, then retry" "$(get_retry_command "$MODE")"
  exit 1
}

# a claim with no pid is live only this long: its maker may not have written the pid yet
CLAIM_GRACE_SECONDS=10

# the age of a dir in seconds, by its mtime; an absent dir reads as ancient
get_dir_age() {
  local dir="$1"
  [[ -e "$dir" ]] || { echo 999999; return 0; }
  local born
  born=$(stat -c %Y "$dir" 2>/dev/null || stat -f %m "$dir" 2>/dev/null || true)
  # an age stat cannot read is young, so a live claim is never torn down
  [[ -n "$born" ]] || { echo 0; return 0; }
  echo $(($(date +%s) - born))
}

# is a claim's owner a live call: a pid that answers, or no pid yet on a claim within its grace
is_claim_live() {
  local owner="$1"
  local claim="$2"
  [[ -n "$owner" ]] && { kill -0 "$owner" 2>/dev/null; return; }
  (($(get_dir_age "$claim") < CLAIM_GRACE_SECONDS))
}

# refuse an apply while another call has claimed the tree
refuse_claim_taken() {
  local owner="$1"
  print_refusal_head
  print_tree_leaf "mode" "$MODE"
  print_tree_leaf "claim" "$CLAIM_DIR"
  print_constraint "another install runs on this tree (pid ${owner:-unknown})"
  print_refusal_body "two pnpm installs on one node_modules interleave its relink" \
    "wait for it to finish, then retry; if no install runs, clear the claim with rhx rmsafe --path $CLAIM_DIR --recursive" \
    "$(get_retry_command "$MODE")"
  exit 2
}

# claim the tree for this one install, released on exit; sets CLAIM_DIR
# .why = two pnpm installs on one node_modules interleave its relink and can leave it half linked
gen_install_claim() {
  CLAIM_DIR="$ROOT/.temp/$SKILL/install.claim"
  gen_dir "$(dirname "$CLAIM_DIR")"

  # a claim dir already there is another call's, live or stale; any other mkdir fault is the host's
  local err
  if ! err=$(mkdir "$CLAIM_DIR" 2>&1); then
    [[ -d "$CLAIM_DIR" ]] || refuse_claim_unmade "$(as_last_line "$err")"
    take_over_stale_claim
  fi

  # release on exit; a signal waits for the pnpm child to finish first, so the claim never frees while pnpm relinks ([i8])
  trap 'release_install_claim' EXIT
  trap 'exit 143' TERM
  trap 'exit 130' INT
  trap 'exit 129' HUP
  err=$(echo "$$" 2>&1 >"$CLAIM_DIR/pid") || refuse_claim_unmade "pid write: $(as_last_line "$err")"

  # under the claim no other call runs ([i8]), so each copy a prior rehearse kept is safe to sweep
  sweep_rehearse_copies
}

# take over a claim whose owner is gone; a kernel lock lets one takeover run at a time, so two calls never both win
# .why = the kernel frees the lock when its holder exits, so the gate can never go stale and is never deleted;
#        a gate that must be judged stale and then removed is a check-then-delete race
take_over_stale_claim() {
  local gate="$CLAIM_DIR.takeover.lock"
  command -v flock >/dev/null 2>&1 || refuse_flock_absent
  # a gate the host will not let this call open (read-only .temp, full disk) renders, never a raw abort
  local gate_err
  if ! gate_err=$( { exec 9>"$gate"; } 2>&1 ); then
    refuse_claim_unmade "gate open: $(as_last_line "$gate_err")"
  fi
  exec 9>"$gate"
  flock -n 9 || { exec 9>&-; refuse_claim_taken ""; }

  # behind the gate, read the owner again: another takeover may have just won
  local owner
  owner=$(cat "$CLAIM_DIR/pid" 2>/dev/null || true)
  if is_claim_live "$owner" "$CLAIM_DIR"; then
    exec 9>&-
    refuse_claim_taken "$owner"
  fi

  # the owner is gone; its claim is stale, so this call takes it over.
  # a fresh call that makes the claim between the rm and the mkdir wins it, and this call refuses
  rm -rf "$CLAIM_DIR"
  local made="true"
  mkdir "$CLAIM_DIR" 2>/dev/null || made="false"
  exec 9>&-
  [[ "$made" == "true" ]] || refuse_claim_taken ""
}

# a claim the host would not let this call make: a full disk, a read-only tree, a permission
refuse_claim_unmade() {
  local why="$1"
  print_refusal_head
  print_tree_leaf "mode" "$MODE"
  print_malfunction "the verb could not claim the tree"
  print_nested "claim: $CLAIM_DIR" "true" "false"
  print_nested "why: $why" "true" "false"
  print_refusal_body "" "clear the cause the host names, then retry" "$(get_retry_command "$MODE")"
  exit 1
}

# refuse a host with no flock: the takeover of a stale claim cannot be made safe without it
refuse_flock_absent() {
  print_refusal_head
  print_tree_leaf "mode" "$MODE"
  print_tree_leaf "claim" "$CLAIM_DIR (stale)"
  print_malfunction "flock is absent, so a stale claim cannot be taken over safely"
  print_refusal_body "" "ask the human to install flock (util-linux), or clear the stale claim with rhx rmsafe --path $CLAIM_DIR --recursive, then retry" \
    "$(get_retry_command "$MODE")"
  exit 1
}

# release the claim on exit, only while this call still owns it
release_install_claim() {
  [[ "$(cat "$CLAIM_DIR/pid" 2>/dev/null || true)" == "$$" ]] && rm -rf "$CLAIM_DIR"
  return 0
}

# refuse a predicted purge that has no consent ([i1])
guard_purge() {
  [[ "$(as_purge_status)" == "needed" ]] || return 0
  print_refusal_head
  print_tree_leaf "mode" "$MODE"
  print_tree_leaf "store" "$STORE_LABEL"
  [[ -n "$PURGE_DETAIL" ]] && print_tree_branch "$PURGE_DETAIL"
  print_constraint "$PURGE_CAUSE"
  print_refusal_body "$PURGE_WHY" "consent to the purge" "$(get_retry_command "$MODE")"
  exit 2
}

######################################################################
# modes
######################################################################
# the purge leaf, where the caller consented: the cause it covers, or naught to purge
print_purge_leaf() {
  local status
  status=$(as_purge_status)
  [[ "$status" == "consented" ]] && print_tree_leaf "purge" "allowed — $PURGE_CAUSE"
  [[ "$status" == "spare" ]] && print_tree_leaf "purge" "allowed (naught to purge)"
  return 0
}

# show what an apply would run, and the consent it would need; run naught
do_plan() {
  compose_pnpm_args "$STORE_TARGET" "$(as_purge_off)" "$SCRIPTS"
  print_turtle_header "heres the wave..."
  print_tree_start "$SKILL"
  print_tree_leaf "mode" "plan"
  print_tree_leaf "lock" "$LOCK"
  print_tree_leaf "store" "$STORE_LABEL"
  print_tree_leaf "tree" "$TREE_LABEL"
  print_tree_leaf "scripts" "$(as_scripts_label)"
  print_purge_leaf
  if [[ "$(as_purge_status)" == "needed" ]]; then
    print_tree_branch "purge: needs consent"
    print_nested "$PURGE_CAUSE" "false" "false"
    print_nested "why: $PURGE_WHY" "false" "true"
  fi
  print_tree_branch "would run"
  print_nested "pnpm ${PNPM_ARGS[*]}" "false" "true"

  # a fresh tree chooses its store and its hooks once, so the plan offers the o9 birth beside the bare apply
  local birth_own
  birth_own=$(get_birth_own_command)
  if [[ "$TREE" == "fresh" && "$birth_own" != "$(get_apply_command)" ]]; then
    print_tree_branch "to apply"
    print_nested "$(get_apply_command)" "false" "true"
    print_tree_branch "or, to birth it with hooks on, on the tree's own store" "true"
    print_nested "$birth_own" "true" "true"
    return 0
  fi
  print_tree_branch "to apply" "true"
  print_nested "$(get_apply_command)" "true" "true"
}

# the store leaf once an apply ran: a birth onto pnpm's default names the store it linked, read back
get_store_label_after_apply() {
  local linked=""
  if [[ "$TREE" == "fresh" && -z "$STORE_TARGET" && -f "$MODULES_YAML" ]]; then
    linked=$(get_yaml_key "$MODULES_YAML" "storeDir") || linked=""
  fi
  [[ -n "$linked" ]] && { echo "kept → $linked (linked now)"; return 0; }
  echo "$STORE_LABEL"
}

# the tree leaf once an apply ran: a birth that linked node_modules is live now, never still fresh
get_tree_label_after_apply() {
  [[ "$TREE" == "fresh" && -f "$MODULES_YAML" ]] && { echo "live (linked now)"; return 0; }
  echo "$TREE_LABEL"
}

# the scripts leaf once an apply ran: a birth with hooks off spent the one chance, so the leaf names the way back
get_scripts_label_after_apply() {
  [[ "$TREE" == "fresh" && "$SCRIPTS" == "off" ]] && { echo "off — the birth ran with hooks off; to run them, clear node_modules, then --birth"; return 0; }
  as_scripts_label
}

# the birth with hooks on, on the tree's own store: the o9 path a fresh tree can take once
get_birth_own_command() {
  (STORE="tree" && SCRIPTS="on" && SCRIPTS_FLAG="--birth" && get_retry_command "apply")
}

# run pnpm headless on the real tree, then read back each declared patch
do_apply() {
  local purge_off
  purge_off=$(as_purge_off)
  compose_pnpm_args "$STORE_TARGET" "$purge_off" "$SCRIPTS"
  PNPM_SHOWN=$(as_pnpm_shown "stdin /dev/null")
  [[ "$purge_off" == "true" ]] && PNPM_SHOWN=$(as_pnpm_shown "stdin /dev/null, purge confirm off")

  local log="$ROOT/.log/role=mechanic/skill=$SKILL/$STAMP.log"
  local lock_before
  lock_before=$(as_file_digest "$ROOT/pnpm-lock.yaml")

  run_pnpm "$ROOT" "$log" "$purge_off"
  [[ "$PNPM_STATUS" -ne 0 ]] && refuse_pnpm_fault "$log" ""

  local lock_after summary
  lock_after=$(as_file_digest "$ROOT/pnpm-lock.yaml")
  summary=$(as_last_log_line "$log")

  check_patches "$ROOT"
  if [[ -n "$PATCH_FAIL" ]]; then
    print_refusal_head
    print_tree_leaf "mode" "apply"
    print_tree_branch "ran"
    print_nested "$PNPM_SHOWN" "false" "true"
    print_patch_unread ""
    print_refusal_body "" "${PATCH_FAIL_FIX:-rerun the apply; if it fails again, refresh the patch against the installed version}" "rhx $SKILL --mode apply"
    exit 1
  fi

  print_turtle_header "$(as_apply_vibe)"
  print_tree_start "$SKILL"
  print_tree_leaf "mode" "apply"
  print_tree_leaf "lock" "$LOCK"
  print_tree_leaf "store" "$(get_store_label_after_apply)"
  print_tree_leaf "tree" "$(get_tree_label_after_apply)"
  print_tree_leaf "scripts" "$(get_scripts_label_after_apply)"
  print_purge_leaf
  print_tree_branch "ran"
  print_nested "$PNPM_SHOWN" "false" "true"
  print_tree_leaf "pnpm" "${summary:-done}"
  [[ "$LOCK" == "refresh" ]] && print_tree_leaf "pnpm-lock.yaml" "$(as_lock_note "$lock_before" "$lock_after")"
  print_tree_leaf "log" "$log"
  print_tree_leaf "patches" "$(get_patches_label)" "true"
}

# the leaves of a patch that did not read back ([i5]); where names the tree the check ran in
print_patch_unread() {
  local where="$1"
  print_malfunction "a declared patch did not read back"
  print_nested "patch: $PATCH_FAIL" "true" "false"
  print_nested "check: $PATCH_FAIL_CHECK$where" "true" "false"
  print_nested "why: $PATCH_FAIL_WHY" "true" "false"
}

# remove each rehearse copy a prior call kept for inspection; call only under the claim ([i8])
sweep_rehearse_copies() {
  rm -rf "$ROOT/.temp/$SKILL"/rehearse.*
}

# the patches leaf: how many patches package.json declares, and that each read back
get_patches_label() {
  [[ "$PATCH_COUNT" -eq 0 ]] && { echo "none declared"; return 0; }
  echo "$PATCH_COUNT declared, $PATCH_COUNT read back ✔"
}

# give a real copy to each file cp could not hardlink because it sits at the
# filesystem's link limit (EMLINK); pnpm's store links one file into every project,
# so popular files reach the limit. any other cp fault sets COPY_FAULT
repair_link_limit_files() {
  local cperr="$1"
  local pattern="^cp: cannot create hard link '(.*)' to '(.*)': Too many links$"
  COPY_FAULT=$(grep -v -E "$pattern" "$cperr" | head -n 1 || true)
  [[ -n "$COPY_FAULT" ]] && return 0
  local line cp_err
  while IFS= read -r line; do
    [[ "$line" =~ $pattern ]] || continue
    cp_err=$(cp -p "${BASH_REMATCH[2]}" "${BASH_REMATCH[1]}" 2>&1) && continue
    COPY_FAULT="a real copy at the link limit failed: $(as_last_line "$cp_err")"
    return 0
  done <"$cperr"
}

# hardlink-copy the tree; give pnpm's metadata files real copies (F8); sets COPY_FAULT
gen_rehearse_copy() {
  local copy="$1"
  local cperr="$2"
  gen_dir "$copy"
  : >"$cperr"
  shopt -s dotglob nullglob
  local entry base
  for entry in "$ROOT"/*; do
    base=$(basename "$entry")
    [[ "$base" == ".git" || "$base" == ".temp" || "$base" == ".log" ]] && continue
    cp -al "$entry" "$copy/$base" 2>>"$cperr" || true
  done
  shopt -u dotglob nullglob
  repair_link_limit_files "$cperr"
  [[ -n "$COPY_FAULT" ]] && return 0

  # files pnpm may rewrite in place: the tree root, node_modules, node_modules/.pnpm
  local dir file cp_err
  for dir in "" "/node_modules" "/node_modules/.pnpm"; do
    [[ -d "$ROOT$dir" ]] || continue
    while IFS= read -r file; do
      cp_err=$(cp --remove-destination -p "$file" "$copy$dir/$(basename "$file")" 2>&1) && continue
      COPY_FAULT="a real copy of pnpm metadata failed: $(as_last_line "$cp_err")"
      return 0
    done < <(find "$ROOT$dir" -maxdepth 1 -type f)
  done
}

# list each real-tree path with a newer mtime than the marker into a file: an alien write ([i3]); exits as find does
# .why = .git, .temp (the copy), and .log (the verb's own log) are the only paths a rehearse may write
get_alien_writes() {
  local marker="$1"
  local found="$2"
  local finderr="$3"
  find "$ROOT" \( -path "$ROOT/.git" -o -path "$ROOT/.temp" -o -path "$ROOT/.log" \) -prune \
    -o -newer "$marker" -print >"$found" 2>"$finderr"
}

# refuse a rehearse whose copy could not be made; pnpm never ran
refuse_rehearse_copy() {
  local copy="$1"
  local cperr="$2"
  rm -rf "$copy"
  print_refusal_head
  print_tree_leaf "mode" "rehearse"
  print_tree_leaf "real tree" "untouched ✔ (pnpm never ran)"
  print_malfunction "the rehearse copy could not be made"
  print_nested "cp: $COPY_FAULT" "true" "false"
  print_nested "log: $cperr" "true" "false"
  print_nested "fix: naught was applied; clear the cause cp names, then retry" "true" "true"
  print_nested_deep "rhx $SKILL --mode rehearse" "true" "true"
  exit 1
}

# refuse a rehearse whose alien scan faulted: a scan that cannot read the whole tree proves naught
refuse_rehearse_scan() {
  local copy="$1"
  local finderr="$2"
  print_refusal_head
  print_tree_leaf "mode" "rehearse"
  print_tree_leaf "copy" "$copy (kept for inspection)"
  print_malfunction "the alien scan could not read the whole tree, so the rehearse proves naught"
  print_nested "why: $(as_last_line "$(cat "$finderr")")" "true" "false"
  print_nested "fix: do not apply on this rehearse; clear the cause find names, then retry" "true" "true"
  print_nested_deep "rhx $SKILL --mode rehearse" "true" "true"
  exit 1
}

# refuse a rehearse that saw a write to the real tree ([i3])
refuse_rehearse_alien() {
  local copy="$1"
  local aliens="$2"
  print_refusal_head
  print_tree_leaf "mode" "rehearse"
  print_tree_leaf "copy" "$copy (kept for inspection)"
  print_tree_leaf "real tree" "touched ✗"
  print_malfunction "rehearse wrote outside its copy"
  local alien
  while IFS= read -r alien; do
    print_nested "alien: $alien" "true" "false"
  done <<<"$aliens"
  print_nested "why: the copy is not sealed; an apply would not be proven safe" "true" "false"
  print_nested "fix: do not apply on this rehearse; if you or a tool wrote these paths while it ran, retry; else send them to the role's maintainers" "true" "true"
  exit 1
}

# refuse a rehearse whose virtual store dir resolves outside the copy; pnpm never ran ([i3])
refuse_rehearse_vdir() {
  local copy="$1"
  local vdir="$2"
  rm -rf "$copy"
  print_refusal_head
  print_tree_leaf "mode" "rehearse"
  print_tree_leaf "real tree" "untouched ✔ (pnpm never ran)"
  print_constraint "the virtual store dir resolves outside the rehearse copy"
  print_nested "virtual store dir: $vdir" "true" "false"
  print_refusal_body "an absolute virtual-store-dir sends the copy's links into a real path, so a rehearse cannot seal it" \
    "set virtual-store-dir relative to the tree root, or skip the rehearse and run the plan" "rhx $SKILL --mode plan"
  exit 2
}

# refuse a rehearse whose declared patch did not read back in the copy ([i5])
refuse_rehearse_patch() {
  local copy="$1"
  print_refusal_head
  print_tree_leaf "mode" "rehearse"
  print_tree_leaf "copy" "$copy (kept for inspection)"
  print_tree_leaf "real tree" "untouched ✔"
  print_patch_unread " (in the copy)"
  print_nested "fix: ${PATCH_FAIL_FIX:-refresh the patch against the version the lock installs}" "true" "true"
  exit 1
}

# run pnpm in a hardlink copy, then prove the real tree untouched ([i3])
do_rehearse() {
  local copy="$ROOT/.temp/$SKILL/rehearse.$STAMP"
  local cperr="$ROOT/.temp/$SKILL/rehearse.$STAMP.cp.log"

  # make the copy
  gen_rehearse_copy "$copy" "$cperr"
  [[ -n "$COPY_FAULT" ]] && refuse_rehearse_copy "$copy" "$cperr"
  rm -f "$cperr"

  # a virtual store dir the copy resolves outside itself would let pnpm write past the seal ([i3])
  local vdir
  vdir=$(get_virtual_store_target "$copy")
  [[ "$vdir" == "$copy/"* ]] || refuse_rehearse_vdir "$copy" "$vdir"

  # pnpm's store dir points inside the copy, so a rehearse adds no files to a shared store (F7, F22);
  # a purge inside the copy unlinks only the copy's names, so the confirm is off there;
  # hooks never run in a copy: a hook (husky's `git config`) reaches past the copy to the real repo, out of the scan's sight ([i3])
  compose_pnpm_args "$copy/.temp/pnpm.store" "true" "off"
  PNPM_SHOWN=$(as_pnpm_shown "stdin /dev/null, in the copy")

  # the log dir exists before the marker, so its birth reads as no alien;
  # the marker is stamped now, since a marker set back would flag writes that came before the rehearse
  local log="$ROOT/.log/role=mechanic/skill=$SKILL/$STAMP.log"
  gen_dir "$(dirname "$log")"
  local marker="$copy/.rehearse.marker"
  touch "$marker"
  run_pnpm "$copy" "$log" "true"

  # scan the real tree for a write
  local found="$copy/.rehearse.aliens" finderr="$copy/.rehearse.aliens.err"
  get_alien_writes "$marker" "$found" "$finderr" || refuse_rehearse_scan "$copy" "$finderr"
  local aliens
  aliens=$(head -n 5 "$found")
  [[ -n "$aliens" ]] && refuse_rehearse_alien "$copy" "$aliens"

  # a pnpm fault is read from its log; the copy proves naught more, so it goes
  if [[ "$PNPM_STATUS" -ne 0 ]]; then
    rm -rf "$copy"
    refuse_pnpm_fault "$log" " (in the copy)"
  fi

  # read each patch back in the copy
  check_patches "$copy"
  [[ -n "$PATCH_FAIL" ]] && refuse_rehearse_patch "$copy"

  rm -rf "$copy"
  print_rehearse_result "$copy"
}

# the render of a rehearse that passed
print_rehearse_result() {
  local copy="$1"
  print_turtle_header "heres the wave..."
  print_tree_start "$SKILL"
  print_tree_leaf "mode" "rehearse"
  print_tree_leaf "lock" "$LOCK"
  # the store leaf reads as in the plan, the apply's target; the copy fetches cold, into its own dir
  print_tree_leaf "store" "$STORE_LABEL"
  print_tree_leaf "copy fetch" "cold, into the copy's own dir (a full relink)"
  print_tree_leaf "tree" "$TREE_LABEL"
  [[ "$SCRIPTS" == "on" ]] && print_tree_leaf "scripts" "off in the copy; hooks run only at the apply"
  print_purge_leaf
  print_tree_leaf "copy" "$copy (removed)"
  print_tree_branch "ran (in the copy)"
  print_nested "$PNPM_SHOWN" "false" "true"
  print_tree_leaf "real tree" "untouched ✔"
  print_tree_leaf "patches" "$(get_patches_label)"
  print_tree_branch "to apply" "true"
  print_nested "$(get_apply_command)" "true" "true"
}

######################################################################
# main
######################################################################
# parse, claim (apply and rehearse), read, predict, guard, then run the mode
main() {
  parse_args "$@"
  guard_tree_root
  guard_pnpm
  guard_lock

  # apply and rehearse claim the tree first, so the read, the prediction, and the guards see a tree no other call moves
  [[ "$MODE" != "plan" ]] && gen_install_claim

  read_tree
  predict_purge

  STAMP=$(as_run_id)

  guard_scripts
  if [[ "$MODE" == "plan" ]]; then
    do_plan
    exit 0
  fi
  guard_purge
  if [[ "$MODE" == "rehearse" ]]; then
    do_rehearse
    exit 0
  fi
  do_apply
}

main "$@"
