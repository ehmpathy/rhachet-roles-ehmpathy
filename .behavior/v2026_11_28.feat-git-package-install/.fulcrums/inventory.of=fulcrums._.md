# inventory.of=fulcrums

| case | title | rework | status | confidence |
|---|---|---|---|---|
| F1 | lift files absent: build from the task spec | clean | settled by director (S1): build from spec, pr says so | 100% |
| F2 | chmod alternative names `git.repo.chmod`, a verb found nowhere | clean | settled by director (S1): out of scope, no chmod line, pr flags it | 100% |
| F3 | `--force` semantics unstated in the task | clean | settled by director (S1): pnpm pass-through, documented | 100% |
| F4 | `--lock` defaults to frozen | clean | open | 85% |
| F5 | `npm ci` stays on the npm entry, leaves the pnpm one | clean | open | 75% |
| F6 | keep pnpm's word `store` against the term blocklist | clean | open | 80% |
| F7 | a rehearse points pnpm's store dir inside its copy, so `--store kept` writes no alien | clean | open; a real rehearse on pnpm 10.24.0 found no alien | 85% |
| F8 | a hardlink copy shares inodes: pnpm metadata files get real copies | clean | open; a real rehearse left the real `.modules.yaml` untouched | 80% |
| F9 | `--purge allow` gates every purge cause, predicted from `.modules.yaml`; confirm off only under it | clean | settled by director (S1): stands | 100% |
| F10 | `--store kept` keeps the link `node_modules` has today; no flag moves back to the shared pnpm store | clean | open | 75% |
| F11 | a rehearse sets the purge confirm off inside its copy; the consent guard runs first, against the real tree | clean | open | 85% |
| F12 | `--store kept` passes the linked store back with its `/v<N>` cut off | clean | settled by a real apply: pnpm appends the suffix itself | 95% |
| F13 | five purge predicates (store, pnpm major, node-linker, virtual store dir, unreadable); a layout move within one major left to pnpm's no-tty abort | clean | open | 75% |
| F14 | the verb boots as `ref`; the hook names it at the moment of need | clean | open | 80% |
| F15 | a file at the link limit (EMLINK) gets a real copy in the rehearse; any other cp fault is loud | clean | open | 85% |
| F16 | four skills that run a raw `pnpm install` (rebase lock, declapract upgrade, set.package install and upgrade) stay as-is; dream caught | dirty | open | 75% |
| F17 | an apply echoes pnpm's own last line, not parsed node_modules counts | clean | open | 80% |
| F18 | a rehearse reports an alien write and keeps its copy; it never restores the real tree | clean | open | 85% |
| F19 | the ambient `.husky`, `package.json`, `boot.yml` edits are out of scope, never staged | clean | open; a guard edit needs the human's mutate grant | 95% |
| F20 | the verb's bash composes as every peer mechanic skill does (positional render operations, parsed flags as file-level data) | clean | open; dream caught for a repo-wide change | 70% |
| F21 | the rehearse sees an alien write by mtime against a marker, not a whole-tree hash | clean | open | 80% |
| F22 | a rehearse fetches into a store inside its copy: a cold install, never a write to a shared or real-tree store | clean | open | 70% |
| F23 | the purge predictor reads the repo's `.npmrc` and `pnpm-workspace.yaml` alone; pnpm's own purge backstops a miss | clean | open | 75% |
| F24 | a claim names its owner by bare pid | clean | open | 80% |
| F25 | a rehearse asks the purge consent an apply asks, so both carry one decision | clean | open | 70% |
| F26 | the verb ships as one file; the operations lib splits out with its second caller (F16) | clean | open | 75% |
| F27 | the verb cites [i1]–[i8] from the route; a repo invariant inventory is a dream | clean | open; dream caught | 70% |
| F28 | the practice `.gitignore` keeps the tree pnpm store out of git; the verb does not check it | clean | open; dream caught | 75% |
| F29 | the verb keeps each install log, unswept | clean | open | 80% |
| F30 | a plan reads the tree without the install claim | clean | open | 80% |
| F31 | the ci acceptance job installs pnpm, as the integration job does | clean | open | 85% |
| F32 | the 19 repo-wide test skips are left to their owners suites | dirty | open; dream caught | 70% |
| F33 | the 5.3 peer lanes read the ambient worktree and miss `.jsonc` / `.yml`; their `.husky` concerns are disputed, and the guard scope is asked of the human | clean | open; grant asked | 85% |
| F34 | pnpm's `<ROOT>` placeholder passes through the stale-lock render verbatim; the mask does not rewrite it | clean | open | 85% |
| F35 | nine render contracts amended in 5.3 (tree leaf, rehearse leaf, fix labels, bad-value mode, fault causes, purge keys, hook birth offer, snap masks, bad-value order), each named with the contract it replaced | clean | open | 90% |
| F36 | the F35 amendments stand for the commander to rule at pr review, not reverted on a peer lane's call: the contracts are this branch's own, unreleased, and two peer lanes asked for them | clean | open; commander rules at pr | 80% |