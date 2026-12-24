# demo.contract-surface case=2 — read the owner at decision time

law: `rule.forbid.writes-into-a-peer-domain` · `rule.require.read-the-owner-at-decision-time` ·
`catalog.of=contract-boundary.kind=control`

walk: service · write → read · out-leak

## 👎 bad

a surf school. the board rental price follows the swell, and svc-wave-reports owns the swell model.

```ts
// svc-rentals, public, grant: svc-wave-reports
setRentalPriceEstimate({ board, price, basis, period })   // wave reports pushes nightly
// svc-rentals db: rental_price_estimate (one per board), read at rental open; on a failed push, "keep prior"
```

- the wave report's output lives in svc-rentals' database: a write into a peer, and a copy
- `basis` and `period` are the swell model's mechanics in the contract (an out-leak)
- "keep prior" papers over an intra-org outage

## 👍 good

```ts
// svc-wave-reports, public, grant: svc-rentals
getOneRentalPrice({ rental }) → IsoPriceWords
// svc-rentals, at rental open: ask wave reports, stamp the official price on the rental; a failed read throws + alarms
```

proof: without it, svc-rentals cannot stamp the official price on the rental; one value is the
smallest fact. the model, its inputs, and its revisions stay in svc-wave-reports.

---

written by human + beaver 🦫
