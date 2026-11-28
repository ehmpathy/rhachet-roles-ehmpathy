# rule.require.distillate-in-prose-before-artifacts-on-a-correction.demo=files-before-the-model

a demo of `rule.require.distillate-in-prose-before-artifacts-on-a-correction`.

## .what happened

each time the decider corrected the driver's model, the driver wrote files at once: rules, demos,
an index. each batch carried the next wrong read of the correction. the decider then corrected the
files, not the model, round after round.

## .which clause each miss broke

| miss | clause |
|---|---|
| rules, demos, and an index written the moment a correction landed | artifacts written before a confirm |
| the batch of files stood as the restatement of the model | a batch of files offered as the restatement |
| the next correction aimed at the files | a correction of the model answered with edits to the files |

## .what the fix looks like

the driver restates the corrected model in two or three prose lines, waits on "yes", then writes
the files once.

---

written by human + beaver 🦫
