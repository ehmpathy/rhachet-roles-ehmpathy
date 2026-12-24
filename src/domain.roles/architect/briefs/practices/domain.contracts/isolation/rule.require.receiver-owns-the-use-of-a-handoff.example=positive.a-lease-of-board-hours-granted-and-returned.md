# rule.require.receiver-owns-the-use-of-a-handoff.example=positive.a-lease-of-board-hours-granted-and-returned

invented, at a surf school.

## .the case

the school leases a block of 20 board-hours to its rental shack for the weekend.

| the school, as lessor, sees | the school never sees |
|---|---|
| the grant: 20 hours, saturday to sunday | how many hours the shack has used so far |
| a revoke or an expiry | what the shack rented, to whom, at what price |
| the remainder handed back at close: 6 hours | the shack's margin, pad, or expected rentals |

monday, the shack hands back 6 unused hours. the school records the return: consumed = 20 − 6 = 14, computed from its own facts.

## .why it is sound

- only commitments cross: the grant, the return, a revoke
- no field on the school's lease changes while the lease is live
- each side owns one scope: the school's pool of board-hours, the shack's rentals. the lease is the seam between them

## .see also

- `rule.require.receiver-owns-the-use-of-a-handoff`
- `rule.require.receiver-owns-the-use-of-a-handoff.example=negative.a-lessor-that-tracks-the-use-of-its-lease.md`
