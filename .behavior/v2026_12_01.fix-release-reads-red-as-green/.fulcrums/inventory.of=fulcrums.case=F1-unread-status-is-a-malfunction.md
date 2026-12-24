# F1 — an unread pr status exits 1 as MalfunctionError

- **the fork**: an unparseable `gh pr view` value is a `MalfunctionError` (exit 1: the system broke, a retry may help) or a `ConstraintError` (exit 2: the caller must fix aught first)
- **taken**: `MalfunctionError`, exit 1. gh exited 0 and still produced an unreadable value; the caller did no wrong, and a rerun may well succeed
- **rework**: clean — one class name and one exit code in one function, plus its snapshot
- **confidence**: 85%. a caller with an old or odd gh build might be framed as "must fix their gh", which reads as a constraint
- **where**: `get_pr_status`, `git.release.operations.sh`
- **verdict**: open
