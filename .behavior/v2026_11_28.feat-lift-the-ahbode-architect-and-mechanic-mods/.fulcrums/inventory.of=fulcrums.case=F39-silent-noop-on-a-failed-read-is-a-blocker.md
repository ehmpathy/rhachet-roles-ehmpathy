# F39 · a no-op with no alarm on a failed read is a blocker

## .the fork

lifted mechanic `rule.forbid.action-on-failed-reads` graded a silent no-op a nitpick. house `rule.forbid.failhide` calls a hidden failure a mega blocker.

- (a) blocker, as a failhide; an absent named bound stays a nitpick
- (b) keep the lifted nitpick

## .taken: (a)

## .rework: clean

## .confidence: 85%

the source author may have meant the alarm as advisory.

## .where

`mechanic/briefs/practices/code.prod/pitofsuccess.errors/rule.forbid.action-on-failed-reads.md`

## .verdict

best-guess.
