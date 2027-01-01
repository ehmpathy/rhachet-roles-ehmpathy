---
from: self
repo: ehmpathy/rhachet-roles-ehmpathy
task: null
---
# what is owed

🟡 this text will be public, and what is sent cannot be taken back. never a private fact.

- what happened: the preship stone asks for the whole test suite before the push. `rhx git.repo.test --what integration --mode apply --thorough` ran 420s and stopped at the bound with 140+ suites unfinished; one suite alone (`git.branch.cutover.integration.test.ts`) took 215s. the driver could prove only the suites its pull touched, and left the rest to ci
- the layer that should have caught it: the integration suite of this repo. the test skill's 420s bound per `--what` type is deliberate ("make the suite fast, never the bound wide"), so the suite that cannot meet it is the defect. no check today tells a suite author that the whole suite has outgrown the bound, so the first to learn it is a driver at preship
- a small idea, to be skepticized: a look at why `git.branch.cutover.integration.test.ts` takes 215s alone, and a ci check that fails when the whole suite, run as the skill runs it, passes the bound
