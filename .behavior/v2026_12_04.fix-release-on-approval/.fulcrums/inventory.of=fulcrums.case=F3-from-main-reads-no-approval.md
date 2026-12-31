# F3: `--from main --into prod` reads no approval

- fork: read the release pr's approval on `--from main` · or read approvals only on a feature-pr apply
- taken: feature-pr only. the wish names "the pr" a crew opened. the peer leaves the release pr ungated by design, so one gate scope serves both trees
- rework: clean — one more call site
- confidence: 85%
- where: `git.release.sh`, the meter check
- verdict: ruled, best guess stands (director, 2026-12-04)
