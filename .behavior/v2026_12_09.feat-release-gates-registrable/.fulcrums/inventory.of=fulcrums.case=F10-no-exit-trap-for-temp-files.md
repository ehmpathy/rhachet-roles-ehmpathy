# F10 — no EXIT trap for the gate temp files

## .the fork
- (a) install an EXIT trap in `run_release_gates` that removes `RELEASE_GATE_TEMP_FILES` on every exit path
- (b) clean the files on the paths that can reach them, and install no EXIT trap

## .taken: (b)
- `git.release.sh` owns an EXIT trap already (`print_release_footers`); `trap … EXIT` in a sourced function replaces it, so the footers (the stamp spend notice, the gate footer) would stop on every path
- the paths that reach a temp file are cleaned: the normal path removes both files after each answer; the INT, TERM, and HUP traps remove them in `_stop_release_gates_on_abort`; both `mktemp` calls are guarded and the second removes the first on a fault
- the one path left is a `$(<file)` read of a file this function just wrote, a disk fault; the files are zero or small and sit in the system temp dir

## .rework: clean
- an EXIT trap that chains to the caller's is a local change in one function

## .confidence: 78%, why low
- chained EXIT traps are fragile in bash, and a reviewer may still grade the leak on a disk fault as a hazard

## .where
- `git.release._.run_release_gates.sh`, `_run_one_release_gate`

## .verdict
- open
