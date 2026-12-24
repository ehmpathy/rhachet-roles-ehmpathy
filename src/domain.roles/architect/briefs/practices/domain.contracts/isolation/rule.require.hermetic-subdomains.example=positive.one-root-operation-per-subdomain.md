# rule.require.hermetic-subdomains.example=positive.one-root-operation-per-subdomain

invented, in a surf school repo. grain: subdomain · way: read · leak: none.

## .the case

the waitlist subdomain sizes a lesson offer.

```ts
// src/domain.operations/lesson/waitlist/getOneWaitlistOffer.ts
import { getOneSeatCount } from '../../roster/getOneSeatCount';
```

the roster exposes one operation at its root. its transformers stay private.

## .the proof

the waitlist needs the seat count to size an offer. the seat count is the smallest fact, and `getOneSeatCount` is the roster's one door to it. the two subdomains release together, so the caller in the code is the proof (`catalog.of=contract-boundary.kind=release`, boundary).

## .see also

- `rule.require.hermetic-subdomains`
- `rule.require.hermetic-subdomains.example=negative.a-peer-imports-a-deep-transformer.md`
