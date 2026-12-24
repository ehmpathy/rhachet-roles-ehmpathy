# rule.forbid.frames-patched-past-their-fit

## .what

never keep a frame alive by patches once its instances no longer fit it. a frame that no new instance fits without a workaround is retired and redrawn from the real instances, not patched once more.

## .why

- each patch is a flag, a special case, or an escape: the frame's cases multiply, and the next author must learn the frame and its exceptions
- the patched frame still reads as a frame. a reader trusts constraints that the instances no longer keep
- every workaround is evidence about the real pattern. patched over, it is lost; set side by side, it is the redraw
- a wrong frame is cheap to redraw while it shares only constraints and suppliables. each patch adds shared body, and raises that cost

## .the smell

- every new instance needs a workaround to fit
- the escapes outnumber the suppliables
- the flags of the frame grow by one per instance (`rule.forbid.constraints-that-vary-by-instance`)
- more forks than instances (`rule.forbid.forked-instances`)
- "the frame does not really fit, but" in a design

## .the test

*did the last three instances fit with no flag, no fork, and no escape?* yes → the frame fits. no → it is past its fit.

## .the cure

1. stop: add no patch for the instance in hand
2. set the real instances side by side again, workarounds included. list what is the same now, and what differs
3. redraw: the pattern may be narrower than the frame claimed, or it may be two patterns
4. migrate each instance to the frame it fits; write the rest plainly
5. retire the old frame: its record, its machinery, its rule

## .what is not a break

- one instance that does not fit: it is not an instance. the frame stands for the rest
- a new suppliable for a variance seen in several real instances: that is the frame as it learns, not a patch

## .enforcement

- a new flag, special case, or escape added to a frame whose last instances each needed one = **blocker**
- a frame kept on record that no current instance fits whole = **blocker**
- a workaround in one instance, with no note to the frame's owner = **nitpick**

## .note

no found case is recorded beside this rule.

## .see also

- `philosophy.frame-driven-architecture` — a frame that no instance fits without a workaround is retired, not patched
- `rule.forbid.unframed-repeat-patterns` — how the redraw is done
- `rule.forbid.workarounds` (driver) — the same stance, for a tool
- `catalog.of=tactic.abstraction._`, `.by smell` — callers fight it with flags: the abstraction is wrong
