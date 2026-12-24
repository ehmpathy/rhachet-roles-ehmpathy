# F3 — credential reads under a pinned HOME get a read-only pointer, never an unpin

- fork: a suite that reads `~/.config/gh` or `~/.rhachet/keyrack` at test time breaks under a temp HOME. (a) unpin HOME for that suite · (b) carry a read-only pointer (`GH_CONFIG_DIR` and kin) to the real dir
- taken: (b) if the case arises. an unpin reopens the hole for that whole suite
- rework: clean — env vars in the fence
- confidence: 75%. git.repo.test exports keyrack secrets as env vars before jest, so most suites never read HOME for credentials; unverified for gh-backed suites
- a concrete instance to check first: `git.commit/external.contracts.integration.test.ts` case2 runs the real `rhachet keyrack get` and asserts `status: absent`; under a temp HOME with no host manifest, keyrack may answer a different status
- where: the fence's env setup
- verdict: open
