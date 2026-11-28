# rule.require.lessee-owns-the-use-of-a-lease

## .what

a lease hands a slice of a resource across a boundary. after the grant, its use belongs to the
lessee alone. the lessor sees three facts and no more:

| the lessor sees | the lessor never sees |
|---|---|
| the grant (amount, term) | how much the lessee has used |
| a revoke or an expiry | what the lessee spent it on, or at what price |
| the remainder handed back at close | the lessee's margin, pad, or expected spend |

the resource consumed = granted − returned. the lessor computes it from its own facts.

## .why

- **the grant is the handoff.** a lessor that tracks use has not handed over; it keeps a remote
  ledger of the lessee's internals, and every change to how the lessee works ripples back
- **each side owns one scope.** the lessor's fact is pool-scoped (the school's board-hours); the use
  is shack-scoped (one shack's rentals). two scopes, two homes; the lease is the seam
  (`rule.require.fact-home-matches-fact-scope`)
- **"which way do the calls run?" is the wrong first question.** a use report that flows lessee →
  lessor obeys the one-way rule and still leaks the lessee's internals. ask whether the fact
  crosses at all, first (`rule.always.ask-whether-before-who`)

## .the test

> does any field on the lessor's lease change while the lease is live?

yes (`drawn`, `spent`, `used`, a live balance) → the lessor carries the lessee's internals. move it
to the lessee. no → the boundary stands.

## .examples

surf school: the school leases a block of 20 board-hours to the rental shack for the weekend.

👎 the shack reports each rental to the school; the school's lease record carries `hoursUsed`; the
school computes the shack's margin on each rental.

👍 the school records the grant (20 hours, saturday–sunday). the shack tracks its own rentals and
prices. monday, the shack hands back 6 unused hours. the school records the return: 14 consumed.

## .enforcement

- a lessor field that moves while the lease is live = **blocker**
- a use, spend, price, or margin of the lessee in a lessor's contract or ledger = **blocker**
- a call lessee → lessor whose payload is use = **blocker**, however one-way it runs

## .see also

- `rule.require.receiver-owns-the-use-of-a-handoff` — the general rule; this is its lease case
- `rule.require.fact-home-matches-fact-scope` — split a fact by scope before you home it
- `rule.always.ask-whether-before-who` — whether a fact crosses, before who writes it
- `rule.require.root-facts-across-durable-boundaries` — what may cross: commitments, never use
- `rule.forbid.aggregate-fields-on-commitments` (domain.objects) — a lease is a commitment; no total of its draws rides on it

---

written by human + beaver 🦫
