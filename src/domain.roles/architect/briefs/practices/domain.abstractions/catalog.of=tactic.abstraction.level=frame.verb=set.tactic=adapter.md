# catalog.of=tactic.abstraction.level=frame.verb=set.tactic=adapter

a member of `catalog.of=tactic.abstraction._`. level `frame`: it makes the instances of a frame interchangeable.

## .the move

declare one frame as the target. put each supplier behind its own instance, an **adapter**, that supplies the frame's suppliables in that supplier's terms. callers know the frame and never the supplier.

a supplier is whoever stands behind the contract: an outside party (stripe, square), or one of our own (a second database, a peer service, an in-memory fake). an adapter is as often written over an internal supplier as over a vendor.

## .the construct

| attribute · mechanism | in an adapter frame |
|---|---|
| constraints | the common contract: its operations, their inputs and outputs, what each promises |
| suppliables | the body of each operation, for one supplier |
| instances | one adapter per supplier |
| instantiation | as an adapter: an implementation of the common contract, interchangeable with its peers |
| enforcement | structural, by compilation: the type |
| registration | by enumeration, where a caller picks by name (`via: 'stripe'`); none, where one is handed in through `context` |

## .why

the caller's cases do not multiply by the number of suppliers: one frame to learn, and any instance fits where another did. a supplier can be added, swapped, or faked in a test with no change to a caller.

the adapter pattern is named from common use (gamma, helm, johnson & vlissides 1994 🟡); the source waits on a fetch.

## .in one line of code

```ts
const invoice = await getOneInvoice({ by: { ref }, via: 'stripe' }, context); // or via: 'square'
```

one frame for an invoice outlet: the same suppliables for stripe and for square. the caller asks for an invoice and names the outlet; one adapter per outlet does the rest. the point is reach: we can talk to any outlet we need, through one contract.

## .in our tools

- declastruct: each supplier is an adapter of the same four suppliables
- a dao: each persisted object behind `getOne`, `findsert`, `upsert`
- `context.sdk*`, `context.dao*`: a caller is handed an instance of the frame, and a test hands it a fake
- `rhachet-brains-*`: nine suppliers behind one contract for a brain (`ask`, `act`)
- `simple-*-cache`: dynamodb, on disk, in memory, behind one cache contract

## .not a translation

an adapter is an instance of a frame with interchangeable peers. a **translation** casts one shape into another at a boundary: `SvcSurfers.Surfer → AppCommon.Surfer` at the gateway (`define.contract-translation`, domain.contracts). there is one cast, and no set of instances a caller may swap.

translation is used inside the pattern: the stripe adapter casts stripe's invoice into ours, and ours into stripe's call. it is a part of each adapter, never the pattern. the pattern is the common frame and the instances behind it.

## .the failure it prevents

a caller that branches on which supplier it has; a supplier's names, errors, and quirks spread through the domain.

## .the test

*could a second supplier take this one's place with no change to a caller?* yes → an adapter. no → the supplier leaks past the frame.

## .relations

- `define.abstraction.level=frame._` — the construct of a frame; its instantiation, enforcement, and registration
- `tactic=composition` — an adapter is the instance most often supplied to another frame
- `tactic=convention`, `tactic=declaration`, `tactic=decoration`, `tactic=generation`, `tactic=lifecycle` — the peers
- `rule.prefer.declastruct` (mechanic) — the frame for remote resources
- `rule.require.dependency-injection` (mechanic) — how a caller is handed an instance
- `define.abstraction.level=_.example=positive.one-frame-many-adapters` — three adapters of one frame
