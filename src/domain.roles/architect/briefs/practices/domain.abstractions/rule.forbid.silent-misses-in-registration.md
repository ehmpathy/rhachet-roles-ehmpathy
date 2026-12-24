# rule.forbid.silent-misses-in-registration

## .what

never let a host ignore, with no error, an instance that was meant to register and did not: a file one letter off the convention, an entry on the list with no instance behind it, an instance present and never listed.

a host that registers by convention or by enumeration fails loud on a near miss, and can report what it registered.

## .why

- the author believes the instance runs. the host never saw it. no error, no log, no test goes red
- the miss is found by its effect, far from its cause: a hook that never fired, a test that never ran, a brief that never booted
- registration is the mechanism that makes a concern unskippable (`rule.forbid.unregistered-mandatory-concerns`); a silent miss turns it back into one that can be skipped, by a typo

## .the smell

- a test file named `*.intergration.test.ts`: never run, never red
- a hook declared, and absent from the host's list of hooks
- a glob in a config that finds zero files, and the run reports success
- "why did it not run?" answered by a diff of two file names

## .the test

*misname one instance by one letter. does the host say so?* yes → loud. no → a silent miss.

## .the cure

1. **by convention**: the host refuses a file in its place that does not fit the form, or lists it as ignored, by name
2. **by enumeration**: the host refuses an entry with no instance behind it; a check refuses an instance in the place that no entry names
3. a search that finds zero instances is an error, unless the author declared that zero is fine
4. the host can print what it registered, on demand

## .what is not a break

- a declared exclusion: an `exclude` list, a marker in the file, with the reason beside it
- a place the host does not claim as its own

## .enforcement

- a host that ignores a near miss in its own place, with no error and no report = **blocker**
- a registration that finds zero instances and reports success = **blocker**
- a host with no way to list what it registered = **nitpick**

## .note

no found case is recorded beside this rule.

## .see also

- `define.abstraction.level=frame._` — registration, the third mechanism
- `catalog.of=tactic.abstraction.level=frame.verb=set.tactic=convention` — a convention also registers
- `rule.forbid.failhide` (mechanic) — a miss that reads as success
- `rule.require.errors-name-the-fix` (ergonomist) — what the refusal says
