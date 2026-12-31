# rule.forbid.runon-branches

## .what

one branch says one fact, or one act. a branch that chains several is a run-on.

before you split a run-on, ask what the reader needs **now**:

- **what they need for their next step** stays: why it happened, and the one act nearest them
- **what they do not need yet** goes behind a command, named once, and never onto a line of its own
- a split alone turns one long line into a long list. the wall is still a wall

## .why

- **a run-on hides its own parts** — the eye finds a branch by its glyph, then reads one thought.
  a second thought after a `;` is read last, or not at all
- **a long list is a run-on turned on its side** — every line costs a read. a line that does not
  change the next act charges the reader for naught
- **the next layer is one command away** — a reader who wants every way out runs it. a reader who
  wants only the next step is not made to wade through the rest

## .the test

1. **does each line change what the reader does next?** a line that does not, waits behind a command
2. **does a branch need a semicolon, a second colon, or "and then"?** it is a run-on

## .the cures

pick the one that fits, after the first test has cut what waits:

1. **split into subbranches** — the cause under the error, each fact on its own branch
2. **say it in fewer words** — one term where three said the same
3. **break out into a treebucket** — a block of its own, under its own label

a comma is no cure: it moves the seam, and the run-on stays.

## .the worked case

the `git.release --mode apply` refusal on a branch whose pull has no review.

### 👎 before — one run-on, every fact at once

```
🐚 git.release --mode apply
   └─ ✋ ConstraintError: no release grant on this tree

🥥 did you know?
   ├─ a commit grant never ships; a release needs its own stamp, which only a sponsor can grant; pr #42 has no approval that counts: no reviews yet; an approval of the pr grants the release too
   └─ git.release.uses set --quant 1
```

### 👎 split, still a wall — one fact per line, all of them shown

```
🐚 git.release --mode apply
   └─ ✋ ConstraintError: no release grant on this tree
      ├─ pr #42 has no approval that counts
      │  └─ no reviews yet
      └─ no release stamp on this tree

🥥 did you know?
   ├─ an approval of the pr grants the release
   ├─ so does a release stamp, from a sponsor: git.release.uses set --quant 1
   └─ a commit grant never ships
```

### 👍 after — why, and the one act; the rest behind a command

```
🐚 git.release --mode apply
   └─ ✋ ConstraintError: pr #42 has no approval that counts
      └─ no reviews yet

🥥 did you know?
   ├─ ask for a review: its approval grants the release
   └─ other ways to grant it: rhx git.release.uses get
```

the stamp, and that a commit grant never ships, now sit under `git.release.uses get`, which names
every way to grant the release. the act follows the cause: changes asked for → address them, then
ask for a fresh look; no pull → the stamp.

## .enforcement

- a branch that chains facts or acts with `;`, a second `:`, or "and then" = **blocker**
- a run-on "cured" by a comma = **blocker**
- a split that shows lines the reader does not need for the next step = **blocker**

## .see also

- `rule.require.treestruct-output` — the treestruct shape, and the treebucket
- `rule.forbid.treestruct-indented-text-as-children` — depth means ownership
- `rule.require.errors-name-the-fix` — the fix, named once
