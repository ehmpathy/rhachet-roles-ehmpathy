# tldr

## severity: blocker

a word that means a different thing in every room never goes in a name, a value, or a label.
`model`, `process`, `handle`, `manage`, `info`, `item`, `generic`, `core`, `standard`, `engine`
and their kin each carry a dozen senses across the org's repos and software at large. name the
fact or the source instead.

---
---
---

# deets

## .what

an **overloaded term** is a word with many live senses in the reader's world. it reads as precise
and names naught: the reader picks the sense they last met, and two readers pick two.

`model`, the case that taught it, already means all of these to someone who reads our code:

| room | what "model" means there |
|---|---|
| ml | a trained predictor |
| data | a schema, an orm class |
| ddd | the domain model |
| price | a formula or a table of rates |
| business | how the company earns |
| ui | a 3d mesh, a view model |
| speech | a mental model, a role model, an example |

so `basis: 'modeled'` tells a reader only "some model was involved", never which one, nor what
kind of fact the value is.

## .the list

each is forbidden in a new name. where the repo keeps a glossary check, its denylist carries
each word, so the check reports it ⛔:

- `model` · `models` · `modeled`
- `process` · `processed` · `processor` · `handle` · `handler` · `manage` · `manager`
- `info` · `information` · `details` · `item` · `items` · `thing` · `things` · `stuff` · `misc`
- `generic` · `general` · `common` · `core` · `base` · `basic` · `simple` · `smart` · `dynamic`
- `standard` · `normal` · `regular` · `engine` · `wrapper`
- and `helper(s)`, which the mechanic role already blocks

`wrapper` stays on the list though one rule name carries it (`rule.require.hook-wrapper-pattern`):
a cited rule name keeps its word, and our own names say what the wrap adds (a log trail, a mutex
guard). a sanctioned use somewhere does not unload the word.

the list governs words we coin. it never reaches:
- a `with*` hof wrapper named for what it adds (`withLogTrail`, `withSimpleMutex`), per
  `rule.require.get-set-gen-verbs` (mechanic)
- a name a package exports (`withSimpleMutex` from `with-simple-mutex`, `withSimpleCache` from
  `with-simple-cache`): cited as code, never renamed
- a house pattern or path the house already names (`rule.require.hook-wrapper-pattern`,
  `contract/handlers/`)

the list is a floor, never the whole test. a word absent from it may still be overloaded.

## .the test

before a word enters a name, a value, or a label:

1. **list its senses** in the org's repos (`rhx git.repo.get lines --repos '<org>/*' --words '<word>'`)
   and in software at large
2. **more than one live sense?** → overloaded. name the fact (what kind of value it is) or the
   source (where it came from)
3. **found in no code, brief, or glossary?** → ungrounded, never approved
   (`rule.forbid.ungrounded-words-in-names`). where the repo keeps a glossary check, a clean exit
   with a ❓ is not a pass

## .why

- the name is the contract (`rule.always.audit-every-name-on-the-first-name-defect`): a word with
  a dozen senses is a contract with a dozen readings
- an overloaded word hides that its author never named the concept
- it spreads: one `modeled` in a value becomes a column, a label, a sms, a dashboard

## .the incident — `modeled`, 2026-11-01, gads route

the blueprint's price `basis` carried `'computed' | 'predicted'`. a reviewer flagged `predicted` as a
member of the expected family. the driver swapped it for `modeled`, across the yield, the cases, the
kits, and a lane slug. the commander: "predicted >>> modeled. never … use the … ambiguous term
modeled ever anywhere ever again."

root cause, five whys:

1. **named after the mechanism, not the fact.** the value came from a price model, so the driver
   named it after the model. the fact is "this price is a prediction, not a computed sample"
2. **replaced the human's word to quiet a tool.** `predicted` was the commander's own term for a
   distinct concept (a basis, not the expected price). the driver asked "how do I clear the flag?",
   never "does this word name a distinct concept?" (the answer was yes, and a glossary row was enough)
3. **read a ❓ as a pass.** `glossary.check` printed `result: no forbidden names` while `modeled`
   sat ❓ absent from every glossary. by `rule.forbid.ungrounded-words-in-names` that is a blocker.
   the tool's last line said "pass" in effect; it now says "ungrounded, not approved"
4. **no collision test.** the driver never listed the word's senses across ahbode/* and software
   (`rule.require.term-collision-check`); one search would have shown seven
5. **no denylist.** no brief blocked the overloaded words, so no hook or reviewer could catch
   it. this rule's list is that denylist

## .examples

### 👎 bad

```
basis: 'computed' | 'modeled'      # which model? what kind of fact?
processLeadCharge                  # charge it? clear it? refund it?
getLeadInfo                        # which facts?
genericPriceEngine                 # covers what? decides what?
```

### 👍 good

```
basis: 'computed' | 'predicted'    # a sampled price vs a prediction
setLeadChargeCleared
getOneLeadPriceDetected
getOneLeadPriceExpected
```

## .the bound

- **extant code is cited as code.** a vendor or extant name keeps its word where it lives
  (`contract/handlers/`, google's "manager account"); our new names never borrow it
- **a word the house defines once stays** (`service`, `flow`, `supply`, `context`): a declared
  term pins it to one sense. to define an overloaded word once, the declaration must exist
  before the first use, never after. `data` is not such a word: no house brief pins it, and a
  bare `data` in a name says naught of which facts (`ref.reviewer.dont-bikeshed-terms`)

## .enforcement

- an overloaded term in a new name, value, or label = **blocker**
- a human's distinct term replaced to clear a tool flag, with no ask = **blocker**
- a ❓ absent word read as approved = **blocker**

## .citations

> "predicted >>> modeled. never fucking use the bullshit ambiguous term modeled ever anywhere ever again"

> "there are other garbage overloaded terms like modeled too that you should instinctively know never to use"

source: the commander, 2026-11-01, gads route

## .see also

- `rule.forbid.ungrounded-words-in-names` — a word in no glossary
- `rule.require.term-collision-check` — the senses test this rule runs
- `rule.forbid.mixed-synonym-families` — the flag that prompted the bad swap
- `rule.forbid.empty-qualifiers-in-names` — a word that tells naught apart

---

written by human + beaver 🦫
