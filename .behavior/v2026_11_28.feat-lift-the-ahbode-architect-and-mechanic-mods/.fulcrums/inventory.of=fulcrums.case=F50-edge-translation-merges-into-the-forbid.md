# F50 · the edge translation merges into `rule.forbid.imperative-escalations`

## .the fork

a declared end must become a step at some layer. the principle: that layer is the outermost one, and the step is computed and applied with no delay.

the sense taken for "no delay": the leaf reads the extant record, computes the step, and applies it in one call; a step computed earlier and applied later (a queued `create`, a saved diff, a plan approved earlier) is the forbidden case.

- (a) merge it into the say forbid rule as a section plus two blocker lines, and into `define.structural-idempotency` as `.the edge`
- (b) a new rule, e.g. `rule.forbid.deferred-imperative-translation`, booted as ref

## .taken: (a)

the translation is the one place a step may live, so it bounds the forbid on steps; a separate ref rule would hide the bound from the boot. the say `.min` grows by one line.

## .rework: clean

a split into its own file and a boot.yml line.

## .confidence: 75%

## .where

`src/domain.roles/architect/briefs/practices/domain.operations/rule.forbid.imperative-escalations.md` (+ `.min`); `define.structural-idempotency.md`

## .verdict

best-guess.
