# rule.forbid.unregistered-mandatory-concerns

## .what

never leave a concern that must never be skipped to each author's call. a mandatory concern is registered with a host, by convention or by enumeration, so that it runs for every subject with no act from the subject's author.

registration `none` means the author applies the frame at each use. that suits an optional concern. for a mandatory one, each use is a chance to forget.

## .why

- a wrapper that an author must add can be left off, and the code runs fine without it. the absence is silent
- the concern is mandatory because a miss does harm: an unauthorized call, a write with no trail, a commit with a secret in it. the one place it is absent is the one that matters
- a host makes the safe path the only path: the subject has no say (`rule.require.safe-by-default`, ergonomist)

## .the smell

- "remember to wrap it in" in a brief or a review
- an auth check called at the top of each endpoint, by each author
- a list of operations that "should have" the wrapper, kept by hand
- an incident whose cause was one subject without the concern

## .the test

*a new subject is added by an author who never heard of this concern. does it apply?* yes → registered. no → left to the author.

## .the cure

1. move the concern to where every subject must pass: a hook, a guard, a middleware of the host, the one entry point
2. register it once, by convention (every file in a place, every name of a form) or by enumeration (a list the host reads)
3. where no host can own it, add an enforcement that refuses a subject without it: a lint, a type that only the wrapped form satisfies

## .what is not a break

- an optional concern, applied where an author chooses: a cache, a retry
- a wrapper that the type of the consumer requires, so an unwrapped subject does not compile: the type is the registration's backstop

## .enforcement

- a mandatory concern applied by a wrapper at each use, with no host and no check that refuses its absence = **blocker**
- a mandatory concern with a lint, and a host within reach that could own it = **nitpick**

## .note

no found case is recorded beside this rule.

## .see also

- `define.abstraction.level=frame._` — registration decides what can be skipped
- `catalog.of=tactic.abstraction.level=frame.verb=set.tactic=decoration` — wrapper, hook, or guard: registration decides which
- `define.abstraction.level=_.example=positive.decoration-by-hook-on-every-tool-call` — a concern no author can skip
- `rule.forbid.scattered-invariant-guards` (domain.constraints) — the same defect, for one invariant
