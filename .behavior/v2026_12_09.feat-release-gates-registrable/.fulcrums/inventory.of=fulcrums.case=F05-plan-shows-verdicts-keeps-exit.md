# F05 — plan shows each verdict and keeps plan's exit code

## .the fork
- (a) a plan with a refused gate exits 2
- (b) a plan shows each verdict and exits as it does today

## .taken: (b)
- the stamp preview already sets this precedent: plan names what apply would meet and never refuses (`git.release.sh:599-606`, `print_release_plan_preview`)
- a plan that exits 2 would break every caller that reads plan's exit as pr status

## .rework: clean
- one exit code

## .confidence: 88%, why low
- a ci job that runs plan as a pre-check would want the 2

## .where
- `git.release.sh`, the plan branch

## .verdict
- open: for the commander, at review
