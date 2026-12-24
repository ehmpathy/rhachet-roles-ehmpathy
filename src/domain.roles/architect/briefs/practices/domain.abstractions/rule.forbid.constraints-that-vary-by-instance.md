# rule.forbid.constraints-that-vary-by-instance

## .what

never let a constraint of a frame differ from one instance to the next: no flag per instance, no special case by an instance's name, no "except for". a constraint is the same for every instance, by definition. what varies is a suppliable, declared as one.

## .why

- a reader who knows one instance no longer knows the outline of all: each must be read for its exceptions
- every flag doubles the cases of the frame; cases multiply where they should add
- the exception sits inside the frame, far from the instance that asked for it, so neither is read whole
- it is the sign `rule.prefer.wet-over-dry` (mechanic) warns of: a flag per instance means it is not yet the pattern

## .the smell

- `if (role.slug === 'mechanic')` in a host
- an option such as `skipGuard: true` that one instance alone sets
- a constraint written with "except for", "unless it is", "for legacy instances"
- a frame whose list of flags grows by one per new instance

## .the test

*can each constraint be said with no instance named in it?* yes → sound. no → a constraint varies.

## .the cure

sort the variance:

1. **real, and seen in more than one instance** → declare a suppliable for it, with the kind of shape it takes
2. **one instance only** → that case is not an instance of this frame. write it plainly, beside the frame, and say why
3. **most instances** → the constraint was wrong. set the instances side by side and redraw (`rule.forbid.frames-patched-past-their-fit`)

## .what is not a break

- an optional suppliable, declared in the frame, that some instances leave empty
- a default, where every instance may supply its own value through the same suppliable

## .enforcement

- a frame with a flag or special case for one instance = **blocker**
- a constraint that names an instance in its own text = **blocker**

## .note

no found case is recorded beside this rule.

## .see also

- `define.abstraction.level=frame._` — constraints and suppliables
- `rule.forbid.hosts-that-branch-on-the-instance` — the same defect, as it shows in a host
- `rule.forbid.speculative-suppliables` — the opposite miss: a suppliable for what never varied
- `define.abstraction.level=_.example=negative.a-shared-body-taken-for-a-frame` — a switch per case, demonstrated
