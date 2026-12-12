# rule.prefer.audit-the-busiest-boundaries-first

## .what

audit a contract's surface on a trigger, and audit the boundaries with the most change first.

## .why

isolation decays with use, and the rate follows the change that crosses the boundary. an audit run only when someone thinks of it reaches the quiet boundaries as often as the hot ones, and reaches the hot ones too late.

## .the triggers

| trigger | audit |
|---|---|
| a consumer is added to a contract | that contract |
| a field, flag, or parameter is added to a contract | that contract, the whole surface, not the addition alone |
| an incident crossed a boundary | that boundary, and each side path around it |
| a plan touches two components | the contract between them, before the plan is drawn |

## .the order

rank boundaries by change: the count of changes that touched both sides in one pull, over the last quarter. the top of that list is audited first.

## .how

run `howto.audit-a-contract-surface`. report both paths: what is declared, and what a caller can observe that is not (`philosophy.contracts-insulate-complexity.lesson=creepage`).

## .enforcement

- a contract that gained a consumer or a field with no audit of its surface = **nitpick**

## .note

drawn from `philosophy.contracts-insulate-complexity.lesson=heatwear`. no found case is recorded beside it.
