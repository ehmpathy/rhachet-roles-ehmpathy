# F11 — one-line appends and the trap install stay in the orchestrator

## .the fork
- (a) extract every other one-line expression of `run_release_gates` into a named leaf: the slug from the path, the detail-plus-quote join, the trap install and its signal codes
- (b) extract what needs a decode (the shim, the verdict chain, the quote rule, the rank, the render pieces) and leave one-line appends and the trap install

## .taken: (b)
- `RELEASE_GATE_SLUGS+=("$(basename "$gate_path" .sh)")` and `RELEASE_GATE_DETAILS+=("$detail"$'\n'"$quoted")` read as their own sense; no mental simulation stands between them and their result, which is the test of `rule.forbid.decode-friction-in-orchestrators`
- the trap install is three lines in the one function that owns the abort path, beside the restore; the exit codes 130, 143, 129 are the shell's own `128 + signal`, and the lines name the signal each handles
- a leaf per line would make the loop read as a list of calls to trivial leaves, the opposite of narrative

## .rework: clean
- each extraction is a local move in one file

## .confidence: 80%, why low
- two lanes in one round asked for these; a third read may ask again

## .where
- `git.release._.run_release_gates.sh`, `run_release_gates`

## .verdict
- open
