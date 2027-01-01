---
from: repo-rules/i001/blocker.1
repo: ehmpathy/rhachet-roles-ehmpathy
task: null
hazardous: no
pointless: no
bothersome: no
---
# what is owed

🟡 this text will be public, and what is sent cannot be taken back. never a private fact.

- where: `src/domain.roles/.evals/` (`cli.ts`, `eval/`, `rubric/`, `verdict/`, `review/`)
- why not here: the harness sat under `src/domain.roles/` before this change. a move is a rename across many files and imports, in no relation to the two architect rules
- the shape: move each operation to `src/domain.operations/evals/`, keep the cli entrypoint thin, and repoint the imports
