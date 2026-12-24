# F2 — the git.repo.get gh captures stay out of scope

- **the fork**: fix `git.repo.get.operations.sh:116` and `:194` (the same `$(gh … 2>&1)` capture, parsed as a value) in this pr, or catch them as a dream
- **taken**: catch as a dream. the hint behind #1564 is pr-specific (`if you need to wait for this pull request …`), and `gh repo list` / `gh repo view` have no incident on record. the wish names "the same wrapper"; these are the same shape in a different skill
- **rework**: clean — the same three-line split at two call sites, with no contract or caller change
- **confidence**: 75%. the commander may prefer one pr that clears every merged gh capture at once
- **where**: `src/domain.roles/mechanic/skills/git.repo.get/git.repo.get.operations.sh`; dream at `.dream/v2026_12_01.fix.git-repo-get-gh-stderr-capture.md`
- **verdict**: open
