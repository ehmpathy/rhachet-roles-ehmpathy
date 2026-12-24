# F5 — the case=6 demo (push, then release, over red) is covered step by step, not as one composite test

- **the fork**: one test that runs `git.commit.push` and then `git.release --watch` in one temp repo over one fake gh; or a test per step of the case=6 sketch (r8 blocker.1, i002)
- **taken**: a test per step. the two skills share no local seam: release finds the pr on its own, via `get_pr_for_branch` (`gh pr list --head <branch>`), never from push's output. only github carries from push to release, and every test fakes github. a composite would join two independent fake runs in one file and prove no seam the step tests do not
  - `[t0]` push finds #223 beside a gh hint, then sets the watch → push case42 (both orders), push watch `[t3]` (`--which`)
  - `[t1]` a rate-limit on the pr view → p9 case6
  - `[t2]` 5 failed checks read as red, nonzero exit → p9 case1
  - `[t3]` `--retry` reruns the failed checks → p9 case2
  - the gh hint on every read, both orders → stderr-hint suite cases 1–12
- **rework**: clean — a composite test is additive: one new case in p9 that runs push first, with no change to any skill
- **confidence**: 75%. the residual is the vision's word "walk": a commander may want the demo as one test for the record, even with no seam it adds
- **where**: `git.release.p9.gh_stderr_hint.integration.test.ts`, `git.commit.push.integration.test.ts`; vision `1.vision.experience.case=6.push-then-release-over-red.md`
- **verdict**: open
