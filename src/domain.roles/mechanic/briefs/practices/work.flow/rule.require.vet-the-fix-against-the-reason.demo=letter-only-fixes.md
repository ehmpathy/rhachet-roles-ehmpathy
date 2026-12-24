# rule.require.vet-the-fix-against-the-reason.demo=letter-only-fixes

a demo of `rule.require.vet-the-fix-against-the-reason`: four fixes on one route, each one done on
the letter of a rule and not on its reason.

## .your own fixes

| the rule's letter | the rule's reason | the letter-only fix |
|---|---|---|
| no boolean on a contract | the dimension has more than two values; walk it | `isFinal` → `finality: 'PROVISIONAL' \| 'FINAL'`, two values again |
| no flag that proxies a commitment | read the commitment the domain already named | a flag swapped to `'INVOICE' \| 'CREDIT_DRAW' \| 'DIRECT_PAY'`, a second name of payment terms the domain had already named |

both landed within an hour of the rules they claimed to satisfy.

## .a reviewer's cures

| the defect (true) | the cure suggested | the rule the cure broke |
|---|---|---|
| a mutex fault halts a write | bypass the lock on fault | a guard fails closed on its own fault |
| a price read misses its cache | fall back to the last cached price | no fallback against an intra-org outage; read the owner |

the driver conceded each point with its cure whole. each closed its concern, and each broke an
architecture rule. the right move: concede the defect, refuse the cure, write the cure the rules
allow.

---

written by human + beaver 🦫
