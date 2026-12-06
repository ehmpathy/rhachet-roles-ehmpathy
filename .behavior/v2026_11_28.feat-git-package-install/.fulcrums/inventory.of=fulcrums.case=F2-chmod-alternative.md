# F2 — the chmod alternative

- **fork**: add `rhx git.repo.chmod --path <path>` as the chmod alternative, as the task says · or defer it until the verb is proven to exist
- **evidence**: this repo has no chmod alternative to fix (`commands.alternatives.jsonc` has none; `init.claude.permissions.jsonc:276` lists `Bash(chmod:*)` under `ask`, no comment). `git.repo.chmod` matches 0 lines in `src/`, `node_modules/rhachet`, and `ehmpathy/*`. the closest paved verb is `chmodsafe`, scoped to `repo=.this` and not shipped
- **taken**: add the alternative only if the verb ships with the lift (it may live in the downstream mod). else defer it and flag it in the pr; a hint to an absent verb breaks `rule.forbid.unpaved-commands-in-hints`
- **rework**: clean. one jsonc entry
- **confidence**: 55%. the task author may know of a verb outside every repo searched
- **where**: 1.vision.yield.md · open questions
- **verdict**: settled by the director (S1). out of scope for this tree: no chmod line lands; the pr flags the deferral
