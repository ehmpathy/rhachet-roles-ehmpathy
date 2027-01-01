# rule.forbid.complexity-expansion

## .what

never answer a problem with a new part, option, or case while a smaller answer is untried.

the forbid peer of `rule.require.complexity-collapse`: that one names the climb; this one names the moves that skip it.

## .why

an added part looks like progress: it is easy to point at, and it answers the exact concern raised. its cost shows up later, as edge cases of its own. those ask for more parts. so a design fixed by addition gets longer each round, and no closer to done.

## .the smells

- a part whose only job is to watch, repair, or explain another part
- a flag that lets the caller choose what the design would not decide
- a second copy of a fact, plus a step to keep the two alike
- a fallback for a fallback
- an exception to a rule, in place of a rule with no exception
- a log or a marker added so that a rare case can be undone by hand
- a review round that closes with more parts than it opened with

## .the test

> after this fix, does a reader keep fewer cases in mind, or more?

more → which rung of the climb was tried first, and why did it not work?

## .the cure

| 👎 expanded | 👍 collapsed |
|---|---|
| a nightly job repairs the count of free boards | derive the count; no job |
| `cancelLesson({ force, notify, keepBoard })` | one behavior; the callers that differ call another operation |
| two cancels race, so a sweep looks for boards freed twice | one lock per lesson |
| a board rental fails, so try three other rental desks in turn | one retry, then say what failed |

## .the bound

some parts are owed. a part that keeps a declared promise, with one line on why no smaller answer works, is no expansion.

## .enforcement

- a part, option, or case added with no line on the smaller answers = **blocker**
- a part whose only job is to mend the output of another = **blocker**
- a boolean option with one caller, or one value in use = **blocker**

## .see also

- `rule.require.complexity-collapse` — the require peer, with the climb
