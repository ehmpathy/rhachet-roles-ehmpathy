# demo.contract-surface case=6 — the hermetic subdomain export

law: `rule.require.hermetic-subdomains` (intra-repo)

walk: subdomain · read · out-leak

## 👎 bad

a surf school repo. the waitlist subdomain sizes a lesson offer.

```ts
// src/domain.operations/lesson/waitlist/getOneWaitlistOffer.ts
import { asSeatCountFromRecords } from '../../roster/seats/asSeatCountFromRecords';
```

the waitlist subdomain reaches into the roster's insides. the roster can no longer change how it
reads its records without a change in waitlist.

## 👍 good

```ts
import { getOneSeatCount } from '../../roster/getOneSeatCount';
// the roster exposes one operation at its root; its transformers stay private
```

proof: the waitlist needs the seat count to size an offer; the seat count is the smallest fact,
and `getOneSeatCount` is the roster's one door to it. an intra-repo leak today is the seed of a
cross-repo contract tomorrow.

## .seen in

an operation in one subdomain imported a transformer from the depths of a ledger subdomain's
balance directory. the fix imports the ledger's root operation.

---

written by human + beaver 🦫
