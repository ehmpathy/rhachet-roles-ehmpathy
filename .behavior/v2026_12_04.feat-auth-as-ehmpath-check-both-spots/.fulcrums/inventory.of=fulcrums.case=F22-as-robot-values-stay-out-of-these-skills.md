# F22 — as-robot:* values stay out of these skills

- **fork**: bhuild#712 lists `--auth as-robot:*` (a token from a named keyrack owner, an env var, or a shell command). adopt it in the commit and pull skills here, or push back?
  - (a) adopt `as-robot:via-keyrack(owner)`, `as-robot:env(VAR)`, `as-robot:shx(cmd)`
  - (b) push back: these skills act only as the ehmpath seaturtle or the gh login
- **taken**: (b), posted on #1663 as a reasoned pushback
  - a radio push may target any repo under any robot; a commit, a pr, and a pr comment here must land under the seaturtle identity that the squash-author guard checks (F3). a token from an arbitrary owner would open a pr whose author the guard cannot resolve
  - the robot here already has its two spots by name: `as-ehmpath-via-keyrack` and `as-ehmpath-via-ambient`. `as-robot:*` would be a second word for the same concept
- **rework**: clean; a new arm in `fetch_github_token_by_auth` and in the identity lookup, if the commander rules for (a)
- **confidence**: 70%
- **where**: `AUTH_VALID_VALUES` in `git.commit.operations.sh`
- **verdict**: **stands**, ruled by the shepherd of briefs #16
