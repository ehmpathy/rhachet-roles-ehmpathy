# F19 — a footer-only snapshot begins with a blank line

## .the fork
- (a) trim the first blank line when the gates footer is the first output
- (b) keep it: the blank line separates the footer from the release tree above it, and the footer is first only when a preflight stops the run

## .taken: (b)
- in a whole release (case14, case15) the footer follows the release tree, and the blank line is the separator the other footers use
- a footer-only render appears only when a preflight (gh) stops the release before the tree prints, and the snapshot then shows the same blank line
- a trim would add a branch to the footer printer for a case that a caller sees only on a failed preflight

## .rework: clean
- one branch in `print_release_gates_footer`, if the commander prefers it

## .confidence: 75%, why low
- the blank line is a nitpick-grade blemish; a reader of the plan preview alone sees it first

## .where
- `src/domain.roles/mechanic/skills/git.release/git.release._.run_release_gates.sh` (`print_release_gates_footer`)

## .verdict
- open: for the commander, at review
