# define.converger.vs=grains

a crossref of two terms: `define.converger` and `define.domain-operation-grains`. each is defined in its own brief; this one declares only how they relate.

## .what

converger is not a fourth grain. it is a second, orthogonal axis: every operation has a grain, and, apart from that, is or is not a converger.

- **grain** asks: what does the operation compose?
- **converger?** asks: is this the operation that compares a declared end with what is, and takes the step?

## .the walk

| grain \ converger? | a converger | not a converger |
|---|---|---|
| **transformer** | *(forbidden: it has no effect to converge)* | `asStripeCustomer` — computes |
| **communicator** | `setIamRole` · `daoSms.upsert` — one supplier, which takes an end, or a read by unique key | `sdkSms.sendMessage` — takes the step it is handed, and compares naught |
| **orchestrator** | `genSmsSent` — joins a dao of ours with a raw sdk communicator | `setLessonReserved` — declares an end, and composes the convergers beneath it |

most operations sit in the right column. the left column is small on purpose: one converger per remote act.

## .which grain a converger takes

its supplier decides.

| the supplier | the converger is | example |
|---|---|---|
| already takes a declared end, a key, or a read by unique key | a **communicator**: it wraps one supplier | a declastruct `setIamRole` |
| takes steps and no more | an **orchestrator**: it joins a dao of ours with a raw sdk communicator | `genSmsSent` |

## .the two that are never one

- a **transformer**: it has no effect to converge
- a **communicator that only takes a step** (`sdkSms.sendMessage`): it does not compare

## .see also

- `define.converger` — the term
- `define.domain-operation-grains` — the grains
- `define.converger.vs=adapter` — the third axis
- `philosophy.convergers-sit-nearest-the-leaves` — why the left column sits low
