# rule.forbid.unproven-contract-surface.example=negative.a-vendor-replica-exposed-to-peers

invented, at a surf school. grain: service · way: copy of an extra-org fact · leak: out.

## .the case

svc-wave-reports keeps a replica of a buoy vendor's reports. the vendor is extra-org, so the copy is sound (`catalog.of=contract-boundary.kind=control`, domain.contracts/boundary).

```
svc-wave-reports exposes getAllBuoyReports({ station, range }) to svc-lessons and svc-rentals
```

## .why it breaks the rule

- the buffer is sound; its exposure has no proof. no peer needs the vendor's report shape
- svc-lessons and svc-rentals now depend on that shape, so a change of vendor breaks both

## .see also

- `rule.forbid.unproven-contract-surface`
- `rule.forbid.unproven-contract-surface.example=positive.a-vendor-replica-kept-inside.md`
