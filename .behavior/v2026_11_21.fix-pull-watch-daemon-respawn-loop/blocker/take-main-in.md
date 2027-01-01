# blocker: take main in

## .the ask

main (7d0d140a) is not yet taken in. the rebase needs a clean tree, and 7 tracked files are dirty.

a human runs, or grants, the one-act reset below. then the route goes on: rebase with no `--unstaged ignore`, `npm run build`, push, green, prod on the APPROVED review.

## .the dirty files

- `.agent/.actors/actor.via.repo=ambient/brain/.claude/hooks.dispatch.manifest`
- `.agent/.actors/actor.via.repo=ambient/brain/.claude/settings.of.repo.json`
- `.agent/repo=.this/role=any/boot.yml`
- `.gitattributes`
- `.gitignore`
- `package.json`
- `pnpm-lock.yaml`

## .the commands run, and their words

1. `rhx git.branch.rebase begin --mode apply` refused:
   ```
   ✋ ConstraintError: unstaged changes found
   ```
   it named the 7 files above, and offered only `--unstaged ignore`, which is ruled out.

2. `git checkout HEAD -- <the 7 files>`, one act, so the settings and the hooks manifest move together:
   - the check-permissions hook (`pretooluse.check-permissions.sh`) refused it:
     ```
     ✋ ConstraintError: this command is not paved
        ├─ blocked: git checkout HEAD -- <the 7 files>
        └─ no paved path fits this part
     ```
   - retried once, unchanged, to ask the human: the permission prompt denied it

## .levers spent

- each file copied first, so naught is lost
- the one dirty file of this route (the S11 row) committed
- no other path to the same reset was tried: it would route around a human deny
