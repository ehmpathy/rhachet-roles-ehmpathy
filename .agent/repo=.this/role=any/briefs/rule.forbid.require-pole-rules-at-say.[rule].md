# rule.forbid.require-pole-rules-at-say

## .what

no `rule.require.*`, `rule.prefer.*`, or `rule.always.*` boots as `say`. a rule boots as `say` only at its forbid pole: `rule.forbid.*` or `rule.avoid.*`. the require pole is `ref`, cited from the forbid as the full detail.

a require that has no forbid twin yet does not earn `say` for that reason: write the forbid twin, boot it, and demote the require.

## .why

- a forbid names a violation a clone can see at the keyboard and a reviewer can point at in a diff. a require names a target, which is easy to drift past without notice
- a require that declares a process ("always do X before Y") leaves no trace in the artifact. a forbid on the artifact that results ("Y with no X") does
- boot tokens are scarce. the pole that bites earns them; the pole that explains is read on demand
- one rule per behavior at `say` keeps the boot free of two voices that say one claim

## .the smell

- `rule.require.*` under `say:` in a `boot.yml`
- a `say` rule whose `.what` reads as a procedure: steps, an order, "before you…"
- a forbid at `ref` while its require twin is at `say`

## .the cure

1. name the violation the require prevents: what does the artifact look like when the rule is broken?
2. write `rule.forbid.<that violation>`, with the cure inside it: the pattern, types, or operations to reach for
3. boot the forbid as `say`; move the require to `ref`; cite it from the forbid as `full:`
4. a require that describes a process with no visible violation: the forbid names the artifact that the skipped process leaves behind

## .the direction of pointers

```
rule.forbid.*   ──▶  rule.require.*   ──▶  howto.* (the guide)
      │                    │               philosophy.* · define.* (the why)
      └────────────────────┴──────────────▶
```

- a forbid points to its require
- both point to the guides and the whys
- a guide or a why points back to the rules that enforce it (`rule.forbid.unruled-concepts`), so a reader who starts at either end reaches the other in one hop

a clone that boots only the forbid can reach all the rest from it.

## .not covered

definitions, philosophies, catalogs, and howtos are not rules; they boot on their own merit.

## .enforcement

- a require-pole rule at `say` = **blocker**
- a `say` forbid that does not name its cure = **nitpick** (`rule.require.forbid-pole-on-boot-choice`)

## .see also

- `rule.require.forbid-pole-on-boot-choice.[rule]` — the same choice, where a pair already exists
- `rule.forbid.unruled-concepts.[rule]` — every concept owes a rule a reviewer can cite
