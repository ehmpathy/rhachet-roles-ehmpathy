---
from: self
repo: ehmpathy/rhachet-roles-ehmpathy
task: null
---
# what is owed

🟡 this text will be public, and what is sent cannot be taken back. never a private fact.

- what happened: the preship stone asks for the whole test suite before the push. `rhx git.repo.test --what integration --mode apply --thorough` ran 420s and stopped at the bound with 140+ suites unfinished; one suite alone (`git.branch.cutover.integration.test.ts`) took 215s. the driver could prove only the suites its pull touched, and left the rest to ci
- the layer that should have caught it: the test skill and the suite of this repo. the skill sets a 420s bound per `--what` type, and this repo's own integration suite cannot meet it, so a driver who follows the preship stone cannot obey both. either the slow suites are a defect to fix, or the skill needs a way to run the whole suite in shards that each meet the bound
- a small idea, to be skepticized: a `--shard i/n` flag on `git.repo.test` that ci already uses in its matrix, so a local run can walk the shards one by one within the bound; and a look at why `git.branch.cutover` takes 215s
