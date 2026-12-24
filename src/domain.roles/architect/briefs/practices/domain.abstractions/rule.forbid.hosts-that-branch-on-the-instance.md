# rule.forbid.hosts-that-branch-on-the-instance

## .what

never let a host treat one declared instance differently because of which instance it is. a host reads the suppliables an instance supplied, and naught else about it: not its name, not its slug, not its place in the list.

this is `rule.forbid.constraints-that-vary-by-instance`, as it shows in a host.

## .why

- the instance's behavior is no longer in its declaration. a reader must open the host to learn what their own instance does
- two instances with the same suppliables behave differently, and no declaration says why
- the host knows its instances by name, so it cannot be published or reused apart from them
- each special case is a suppliable that was never declared

## .the smell

- `if (role.slug === 'mechanic')` in a host
- a list of instance names inside the host: an allowlist, a denylist, "legacy ones"
- a rename of an instance that changes how the host treats it
- a host test that names a real instance to reach a branch

## .the test

*rename the instance, and change no suppliable. does the host act the same?* yes → sound. no → the host branches on the instance.

## .the cure

1. find each branch, and what it was for
2. declare a suppliable that carries that difference, typed; the instance supplies it
3. the host reads the suppliable; delete the name from the host
4. a difference one instance alone will ever have → that case is not an instance (`rule.forbid.forked-instances`)

## .what is not a break

- a host that uses an instance's name as a key: to log it, to list it, to find it
- a branch on a declared suppliable, such as a kind with a closed set of values

## .enforcement

- a host with a branch on the identity of an instance = **blocker**
- a list of instance names kept inside a host = **blocker**

## .note

no found case is recorded beside this rule.

## .see also

- `rule.forbid.constraints-that-vary-by-instance` — the parent claim, for every frame
- `rule.forbid.control-flow-in-declarations` — the leak in the other direction
- `rule.forbid.untyped-suppliables` — the cure needs a declared kind
- `catalog.of=tactic.abstraction.level=frame.verb=set.tactic=declaration` — the tactic
