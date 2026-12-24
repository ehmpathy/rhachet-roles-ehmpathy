# F1 — the fence refuses any real path outside the roots, not only link crossings

- fork: (a) refuse only a write whose lexical path is inside the roots but whose real path leaves them, the wish's literal shape · (b) refuse any write whose real path is outside the roots
- taken: (b). the wish's first outcome reads "never writes outside it"; (b) says that in one rule and covers (a) whole
- rework: clean — one predicate in one file
- confidence: 85%. a suite may write outside `/tmp` and the repo on purpose; the full run in 5.1 will show it
- where: the fence predicate
- verdict: open
