# F9 — a link to an executable file under the real HOME proceeds

- found in 5.1: `git.repo.test.bound` builds a fake PATH dir that links host tools, among them `node-gyp` in the fnm install at `~/.local/share/fnm/...`. the c8 rule (refuse any link under the real HOME) refused it, and 5 of its cases went red. a tool dir under HOME is how node is installed on a dev box, so the same fixture shape can recur
- fork: (a) refuse every link under the real HOME, and rewrite each such fixture to copy or wrap the tool · (b) admit a link whose real target is a regular file with an execute bit
- taken: (b). a link is dangerous when a child writes through it. an executable is run, and a settings file, a directory, or an absent path (what a child would create) is never an executable. c3-c6 still refuse a fixture write through any link that leaves the roots
- rework: clean — one leaf (`isExecutableFile`) and one early return in `assertLinkOutsideRealHome`
- confidence: 70%. a file with an execute bit under HOME is admitted though a child could write it; none is known. the c8 demos and the clamp use a settings file, which stays refused
- where: `src/.test/assertLinkOutsideRealHome.ts`
- verdict: open
