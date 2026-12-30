# F18 — a remedy line names `gh auth login`; no paved verb covers it

- **fork**: reviewers flag remedy lines that name a command no `rhx` verb wraps (a gh login), and husky edits in the diff. wrap the command, or keep the lines?
  - (a) pave a gh-login verb in this change
  - (b) keep the remedy lines; the husky edits are not this change
- **taken**: (b)
  - a gh login is an interactive step on the human's own box; a wrapper adds no safety and would be a twin of the cli
  - the lines name the exact step a human runs, which is what an error that names the fix owes
  - the husky files are work-tree edits made before this route began; the pr stages none of them (see F13)
- **rework**: clean
- **confidence**: 70%
- **where**: `keyrack.operations.sh`, `git.commit.push.sh`, `.husky/*`
- **verdict**: **stands**, ruled by the shepherd of briefs #16
