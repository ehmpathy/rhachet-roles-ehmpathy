# demo.contract-surface case=4 — no mirror of an intra-org fact

law: `rule.forbid.mirrors-of-intra-org-resources` · `rule.forbid.writes-into-a-peer-domain` ·
`catalog.of=contract-boundary.kind=control`

walk: service · copy · no leak beyond the copy itself

## 👎 bad

a surf school. svc-lessons leases each board for a lesson. svc-rentals must not rent a leased board.

```
svc-rentals db: board_lease_local (a copy of svc-lessons' board leases)
  "so the return desk can decide while svc-lessons is down"
```

- two homes for one fact; they drift
- a workaround for an outage we control and can cure

## 👍 good

```ts
// svc-rentals, each return-desk tick
const lease = await svcLessons.getOneBoardLease({ ref })   // a failed read throws + alarms
```

proof: without the lease, the desk cannot know whether the board is promised to a lesson; the
lease's state is the fact it needs. intra-org, we fix the owner, never fault-tolerate ourselves
against ourselves.

---

written by human + beaver 🦫
