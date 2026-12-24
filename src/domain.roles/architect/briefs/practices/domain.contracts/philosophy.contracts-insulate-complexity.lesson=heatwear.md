# philosophy.contracts-insulate-complexity.lesson=heatwear

## .the physical fact

insulation does not last. heat, moisture, and dirt degrade it, and the rule of thumb for a transformer is that its insulation life halves for each 10 °C rise in temperature. so an insulator is inspected on a schedule, and the hottest parts are inspected most often.

## .the lesson

isolation is a condition to keep, not a trait a contract has once it is written. it decays under use:

- each new consumer asks for one more field
- each incident adds one flag
- each caller that leans on an observed behavior turns that behavior into surface

the rate follows the heat. a boundary that many changes cross each month loses isolation faster than a quiet one.

## .an illustration (surf school, invented)

the contract from lessons to payments starts with three fields. a year of feature work later it has eleven. one is `skipRefundCheck`. one is read by the mobile app alone. no single addition looked wrong, and no one audited the whole.

## .the rules that already enforce it

| rule | its part |
|---|---|
| `howto.audit-a-contract-surface` | the inspection itself |
| `rule.always.ask-whether-before-who` | the check at the moment a fact is about to cross |
| `rule.forbid.unproven-contract-surface` | each addition owes a proof, which slows the wear |
| `rule.forbid.consumer-shaped-contracts` | the "one more field for this consumer" request, refused |

## .the gap

the audit has no trigger and no order of priority. `rule.prefer.audit-the-busiest-boundaries-first` (in `isolation/`) fills it.

## .where it parts

a worn insulator is replaced. a worn contract is repaired in place, one removal at a time, and each removal needs its consumers moved first. so wear costs more to undo in software than it does in a substation, which is the reason to inspect early.
