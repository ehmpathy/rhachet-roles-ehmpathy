# rule.require.examples-declare-their-polarity

## .what

an example file declares, in its filename, whether it shows the practice kept or the practice broken:

```
$brief.example=positive.$slug.md    # the practice, kept
$brief.example=negative.$slug.md    # the practice, broken: what it looks like, and how it fails
```

one case per file, one polarity per file. a failure and its repair are two files, which cite each other.

## .why

- **a reader who copies must know which to copy.** an example file found by search is read with no context. a negative one with no label is a template for the defect
- **a list of files is then an index.** it shows, per brief, what to do and what to avoid, with no file opened
- **a robot samples examples.** an unlabeled negative example pulled into context reads as precedent
- **it forces the split.** a file that shows "the bad shape, then the fix" has two cases. the polarity in the name has no honest value for it

## .the test

> could a reader paste this file's main code block into prod?

- yes → `positive`
- no → `negative`
- "the first block no, the second yes" → two files

## .how

- name the slug for the case, not the verdict: `negative.customer-create-pinned-by-a-key-from-the-email-alone`, not `negative.bad-key`
- a negative example says what was found, and how it breaks, step by step. it points at its positive twin for the repair
- a positive example says the shape, and what it keeps
- mark code blocks inside too (👍 · 👎), so a copied block carries its polarity

## .examples

```
rule.forbid.refused-twin-creates-thrown-as-failures.md
rule.forbid.refused-twin-creates-thrown-as-failures.example=negative.role-create-refused-under-two-calls.md
rule.forbid.refused-twin-creates-thrown-as-failures.example=positive.role-create-refused-read-as-found.md
```

👎 `…example=role-via-get-then-set.md` — kept or broken? the name does not say

## .enforcement

- an `.example=` file with no `positive.` or `negative.` ahead of its slug = **blocker**
- a file that shows a failure and its repair together = **blocker**: two cases (`rule.forbid.shoehorned-briefs`)
- a negative example with no pointer to a positive twin, where one exists = **nitpick**
- an extant unlabeled example: rename it when its brief is touched; no sweep

## .see also

- `rule.forbid.shoehorned-briefs` — one case per file
- `rule.require.timeless-lessons` (learner) — a demo belongs in its own `example=` file
