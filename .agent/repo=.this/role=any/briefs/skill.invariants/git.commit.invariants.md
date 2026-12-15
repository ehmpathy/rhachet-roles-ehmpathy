# git.commit invariants

## a branch's parent is an ancestor of HEAD

the parent branch — the boundary of the commits this branch owns, `parent..HEAD` — is a local branch whose tip is in HEAD's history, else the base branch (`main`). a branch that is not an ancestor never counts as the parent, however close its merge-base sits.

### .why

- the cont guard (`git.commit.set`), the pr title and body (`git.commit.push`), and the cutover hint all read `parent..HEAD`. that range lists exactly this branch's commits only when the parent sits inside HEAD's history
- a peer cut from one of this branch's commits shares a merge-base past `main`. a nearest-merge-base scan took it as the parent, cut our commits out of the range, and made the demanded prefix flip as the peer moved (#1679)
- so a peer with commits of its own can no longer move the prefix the tool demands

### .rule

| candidate branch | admitted as parent? |
|------------------|---------------------|
| tip is an ancestor of HEAD, tip ≠ HEAD | yes; the closest one wins over `main` |
| tip = HEAD, or tip contains HEAD | no (distance 0) |
| shares a merge-base with HEAD, tip not in HEAD's history (a peer) | no |
| no shared history past `main` | no |

### .boundary cases

- a stack parent that advances after its child is cut is no longer an ancestor, so it is not admitted, and its commits count as the child's. a `fix:` / `feat:` is refused loud (the cont guard names the parent's feat), but a `cont:` from a child with only a chore lands against that feat, and the pr title becomes the parent's; the demanded prefix moves when the parent moves. a rebase onto the parent restores the stack
- while a stacked child has no commit of its own, its parent's tip = HEAD, so the parent is skipped and the parent's commits count against the child's first commit. this predates the invariant and is tracked apart
- a branch parked on one of this branch's own commits (a peer cut from our `feat` before its first commit, a `git branch backup`) is an ancestor, so it is admitted, wins as closest, and hides the commits up to it until it gains a commit of its own. topology cannot tell it from a true stack parent; the cure records the parent as a fact at cut time. a known gap, tracked apart

### .enforcement

- runtime: `get_closest_ancestor_branch` admits a candidate only after `git merge-base --is-ancestor "$branch" HEAD` (`src/domain.roles/mechanic/skills/git.commit/git.commit.operations.sh`)
- devtime: `git.commit.set.integration.test.ts` `[case55]`, red without the guard; `[case12]` keeps the true stack green
