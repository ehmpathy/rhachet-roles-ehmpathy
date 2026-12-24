# F15 — red gates, hooks, and debris outside this change stay

- found in the 5.1 peer round: reviewers grade the `.husky/*` rewrites, the red suites that follow from them, the blocked acceptance gate, and the debris of the red proof as part of this change
- fork: (a) leave them to their owners and cite why · (b) fix each here
- taken: (a)
  - `.husky/*`, `package.json`, `pnpm-lock.yaml`, the deleted patches, and the actor `.claude` files are modified in the tree before this work began, and the commander bound this change to leave them alone. the hook output, its lock id, the `git add` remedies, and the red `check.timestamps` suite belong to that change
  - acceptance needs the keyrack key `EHMPATHY_SEATURTLE_GITHUB_TOKEN`, which only a human can set. the yield names the command. an agent that reads or writes that credential breaks the credential bound
  - the two debris files sit in the worktrees parent dir, outside every path a paved tool reaches. a human removes them. no fixture of this change leaves them: the red proof that did was the one run with the fence off
  - the vision yield names the host paths of the cause (the tracked grove link, the fixture link target) because they are the evidence the vision was approved on. its four log stamps are masked as `<stamp>`, and its host paths stay
  - `withHomeOfHost` swaps env only, with no disk or network, so a unit test is the right grain
- rework: clean — each is a separate change that lands beside this one
- confidence: 80%
- where: `.husky/`, the yield, `jest.acceptance.prepare.ts`
- verdict: open
