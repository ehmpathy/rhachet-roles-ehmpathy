# rule.require.complexity-collapse

## .what

before a design grows, collapse it. solve by elimination, then by constraint. add a part only where neither can work.

climb in this order, and stop at the first rung that solves it:

1. **disown** — does this part's own promise break without a fix? no → name the owner, and stop
2. **eliminate** — remove the step, the copy, the option, or the exception that lets it happen
3. **reuse** — which extant part already carries this signal, record, or check?
4. **constrain** — make the case impossible to reach: a closed type, a natural key, one lock, a refusal before any cost
5. **add** — only here. say in one line why rungs 1 to 4 could not work

## .why

complexity is a count: the cases a reader must keep in mind, and the parts we must run.

- each independent option, flag, or exception **multiplies** the cases. five booleans are thirty-two
- each part — a process, a copy, a log, a role — is owned forever, and brings edge cases of its own. those ask for more parts
- so a design solved by addition never settles. each answer opens the next question
- an elimination divides the count. a constraint caps it. an addition multiplies it

`howto.dimensional-decomposition` walks the cases forward, so that none is missed. this walks the same grid backward, to find the axis that can go.

## .the test

> per part: if it vanished, which promise would break?

none → eliminate it.

> per axis: does the domain vary here, at two real call sites or more?

no → it is a constant, or it goes.

> per fix: does the design have fewer cases after it, or more?

more → you are at rung 5. is the line that says why there?

## .examples

a surf school's `cancelLesson` promises: the lesson is off, and its board is free.

| the problem | 👎 exploded | 👍 collapsed |
|---|---|---|
| the surfer may miss the email | a resend loop, a read receipt, a retry log | **disown**: the notifier owns delivery |
| the count of free boards drifts | a nightly repair job | **eliminate**: derive the count from live lessons |
| was the storefront down last night? | a probe that loads it every ten minutes, with a schedule, a role, and an alarm | **reuse**: the access log its visitors already write |
| two cancels race | a sweep that finds a board freed twice | **constrain**: one lock per lesson; the second cancel is a no-op |

## .the bound

- a collapse never drops a promise. fewer cases by a silent loss is a defect, not a collapse
- few lines is not the aim; few cases is. a dense one-liner with five flags is not collapsed

## .enforcement

- a part added with no line that says why rungs 1 to 4 could not work = **blocker**
- a part that serves no declared promise = **blocker**
- a fix that repairs the output of a part that could go = **blocker**
- an option or an open type that no two call sites vary = **blocker**

## .see also

the rungs, each in depth:

- disown — `rule.forbid.multiplicative-composition` · `rule.require.bounded-contexts` (mechanic)
- eliminate — `rule.require.fewer-paths-via-idempotency` · `rule.require.solve-at-cause`
- constrain — `philosophy.constraints-shrink-the-space` · `define.constraint.grain=enforcement` · `rule.forbid.illegal-values-constructible`

the forbid peer: `rule.forbid.complexity-expansion` — the moves that skip the climb.
