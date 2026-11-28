# F2: the lint's bash test lands as a jest port

## .the fork
the wish asks each file word for word. `domain.operations.lint.test.sh` is a bash test; this repo forbids `.test.sh` at blocker (`rule.require.jest-tests-for-skills`).
- (a) lift it verbatim; a reviewer blocks it
- (b) port its 11 cases into `domain.operations.lint.integration.test.ts`; the bash file does not land

## .taken
(b). the house rule is a blocker, and the 11 cases survive intact in the port, each with a snapshot. the two blueprint fixtures land verbatim, so the port tests the same inputs.

## .rework
clean: one test file swap.

## .confidence
85%.

## .where
`src/domain.roles/architect/skills/domain.operations/`

## .verdict
open
