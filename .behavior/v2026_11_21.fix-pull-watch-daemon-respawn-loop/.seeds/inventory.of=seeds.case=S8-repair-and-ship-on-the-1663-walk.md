# S8 — repair #1456 and ship it ahead of every part that waits

## .said

repair roles-ehmpathy #1456 and ship it ahead of every part that waits. the order is carried into this tree at .behavior/.seeds/carried/2026-12-30.relay.shepherd-c5b3b076.1456-repair-and-ship.md: read it whole, it holds the six steps. outcome owed: #1456 repaired, its head pushed and green, the vision and pr description true. the tree reads 236 dirty paths at 60ab3ff8: settle what they are before you push. no release: the commander looks again first. when the head is pushed and green, say so to me with the sha, and I text it to the ktlo director the same hour.

the six steps, verbatim from the carried relay:

1. rebase on main, which has #1663
2. refactor onto the walk of #1663. `--auth as-ehmpath`, the default, now looks in keyrack, then in the box's own robot login. so the watch takes its token from that walk, and each read of its own for keyrack or gh goes. the commander expects this to make the pull smaller. a token that keyrack grants and github refuses must fall to the box's login too, and never pause the watch
3. #1947, the code half: a refused read of the checks costs the checks alone. reviews, comments and conflicts are still watched, and the clone is told once what is not, and why
4. #1947, the declaration: `provision/github.apps/resources.app.ehm-a-seaturtle.ts` gains, under `permissions.repository`, with its reason above it as its peers have: `// git.pull.watch — read the checks of a pr, on private repos too` / `checks: 'read',`. a plan of it should show no change once this line is in
5. #1528, as the issue has it, only what the rebase leaves of it
6. its vision and its description true at the new head, and each red check cured or proven a flake

do not add beyond these.

## .settled

- the token comes from #1663's walk (keyrack, then the box's robot login); the watch's own keyrack and gh token reads go
- a keyrack token github refuses falls to the box's login, never a pause
- a 403 on the checks read costs the checks only; the rest stays watched; the clone hears once
- the 236 dirty paths are sorted before the push: keep what is this route's, drop main's routes seen from a stale base
- no release; report the green head sha to the director

## .landed

| where | what |
|---|---|
| branch | rebased on main with #1663; all 7 commits kept |
| `git.pull.watch.token.sh` | the token comes from `fetch_github_token_by_auth`; the watch's own keyrack and gh reads are gone |
| `git.pull.watch.daemon.sh` | keyrack spot per root, then the robot login once (F20); a refused token falls to the login |
| `git.pull.watch.github.sh` | a 403 on check-runs marks the checks unwatched; the other reads go on |
| `git.pull.watch.alert.sh` | the once-told checks note; login texts in place of the grove ones |
| `provision/github.apps/resources.app.ehm-a-seaturtle.ts` | `checks: 'read'` under `permissions.repository` |
| `git.pull.watch.daemon.sh` | a held pause note drops on resume (#1528) |
| tests | `token`, `token.root`, `checks`, journeys recast; 16 files green |
