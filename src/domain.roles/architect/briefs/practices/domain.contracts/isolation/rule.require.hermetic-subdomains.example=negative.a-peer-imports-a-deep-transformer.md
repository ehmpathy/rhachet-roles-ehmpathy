# rule.require.hermetic-subdomains.example=negative.a-peer-imports-a-deep-transformer

invented, in a surf school repo. grain: subdomain · way: read · leak: out.

## .the case

the waitlist subdomain sizes a lesson offer.

```ts
// src/domain.operations/lesson/waitlist/getOneWaitlistOffer.ts
import { asSeatCountFromRecords } from '../../roster/seats/asSeatCountFromRecords';
```

## .why it breaks the rule

- the waitlist reaches into the roster's insides
- the roster can no longer change how it reads its records without a change in the waitlist
- an intra-repo leak today is the seed of a cross-repo contract later

## .see also

- `rule.require.hermetic-subdomains`
- `rule.require.hermetic-subdomains.example=positive.one-root-operation-per-subdomain.md`
