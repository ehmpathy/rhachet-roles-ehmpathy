# demo.contract-surface case=7 — the extra-org buffer stays in

law: `define.control-boundary` · `rule.require.hermetic-subdomains`

walk: service · copy (extra-org) · out-leak

## 👎 bad

a surf school. svc-wave-reports buffers a buoy vendor's readings. the vendor is extra-org, so the
copy is honest.

```
svc-wave-reports keeps a replica of the buoy vendor's reports
...and exposes getAllBuoyReports({ station, range }) to svc-lessons and svc-rentals
```

the buffer is honest; its exposure is not. peers now depend on the vendor's report shape.

## 👍 good

```
the replica stays inside svc-wave-reports.
peers ask domain questions: getOneSwellForDay, getOneRentalPrice.
```

proof: no peer needs the vendor's report shape; each needs one domain answer derived from it.

## .seen in

a service keeps a replica of an ad vendor's reports. the leak was a call that offered the vendor's
report rows to two peers; the peers ask for a period's spend and a unit price instead.

---

written by human + beaver 🦫
