# F12 — an ambient fault is named as a miss, and the refusal is a constraint

- **fork**: when the ambient spot cannot read (a `gh` binary absent, a failed graphql read), which class does the refusal take?
  - (a) a `MalfunctionError`, exit 1: the machine is broken, a retry may help
  - (b) a `ConstraintError`, exit 2, with the fault named on its spot line: the caller reached a box with no usable gh login, and the fix is the caller's (log gh in, or pick the keyrack spot)
- **taken**: (b), with one split. every read of the ambient spot that fails closed (`gh` absent, a graphql 401, a corrupt git config) is a named miss at exit 2: the line carries the tool's exit and words, and the fixes are ones only the caller can run. a walk that cannot begin (no scratch file can be made) is a `MalfunctionError` at exit 1: the walk and the ambient read return 3, and both commit callers emit it. a nonzero keyrack read propagates the same way
- **rework**: clean — the class sits in one emit per caller
- **confidence**: 70% — an absent `gh` binary can read as a machine fault, and the fault line says so
- **where**: `skills/git.commit/keyrack.operations.sh` (`fetch_github_token_ambient`, `fetch_github_token_by_auth`), refusals in `git.pull.comment.operations.sh` and `git.commit.push.sh`
- **proof**: `keyrack.operations.walk.integration.test.ts` [case4] [t7] and [t8] fail the third and the first `mktemp` and assert exit 3; red when the `|| return 3` is removed
- **verdict**: **stands**, ruled by the shepherd of briefs #16
