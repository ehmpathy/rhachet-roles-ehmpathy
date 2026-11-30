# F22: the two no-tests renders draw two states, not one state twice

- fork: redraw play [case6] (`├─ status: constraint`) and scope [case11]/[case14] (`├─ status` → `│  └─ ✋ constraint`) as one shape, or hold that they render two states
- taken: hold. play [case6] is refused before any run: its path scope matched 0 files, so no status tree ever opens and the refusal is one `status:` line. scope [case11] matched 2 files by path, the run began (the status tree opened under its timer), and its `name://` filter matched no test at runtime, so `output_no_tests` closes the open tree in place (`git.repo.test.sh`, `in_status=true`). "matched: 2 files" is true there: the path scope did match 2 files; the name scope filters inside them. one render per state is the rule `output_no_tests` already follows
- rework: clean. a single shape is one branch in `output_no_tests`
- confidence: 85%
- where: `git.repo.test.sh` `output_no_tests`; play and scope snapshots
- verdict: disputed at verification review (i005 r011)
