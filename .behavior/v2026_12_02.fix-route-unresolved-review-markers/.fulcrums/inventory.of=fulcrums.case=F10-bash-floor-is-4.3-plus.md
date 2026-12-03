# F10 — the skill's bash floor is the repo's: 4.3+, not stock macOS 3.2

- **the fork**: reviewers flagged `mapfile` (bash 4) and empty-array expansion under `set -u` (an error before bash 4.4). (a) rewrite for bash 3.2 · (b) keep the floor the mechanic skills already declare
- **taken**: (b)
- **why**:
  - `mapfile` appears in 15+ mechanic skills (`git.commit.set.sh:1005`, `git.pull.description.set.sh:114`, `review.by.sh:109`, `grepsafe.sh:1505`, and more), and `git.package.patch.sh:89` declares the floor: "the subskills need bash >= 4.3 (mapfile, a nameref), as other mechanic skills do"
  - a 3.2 rewrite of one skill does not move the floor; a mac with stock bash already cannot run its peers
  - ci and the test runner use bash 5, where every path here is proven (case14 `[t1]` runs the refresh with empty `added` and `overwritten` arrays)
- **rework**: clean — a portable read loop and `${arr[@]+"${arr[@]}"}` guards, all inside `markers.sh` and `init.sh`
- **confidence**: 85%. the 4.3 vs 4.4 gap on empty arrays under `set -u` is real; the floor note says 4.3 for `mapfile` and namerefs. a repo-wide floor declaration (4.4+) is the cleaner home for that, not one skill
- **where**: `declapract.upgrade/{markers,init}.sh`
- **verdict**: split at review i002. `mapfile` (4.0) stays, under the declared floor; reviewers conceded it. the empty-array point was real at 4.3, so the code no longer leans on 4.4: counts come from counters, `print_tree_list` checks `$#` before it builds an array, `markers.sh` reads its array only when non-empty, and the two possibly-empty list expansions use `${arr[@]+"${arr[@]}"}`
