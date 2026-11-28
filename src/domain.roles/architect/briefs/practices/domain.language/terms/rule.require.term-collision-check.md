# tldr

## severity: blocker

vet a candidate term against its neighbors, not just its definition.

before a term lands, check it against the artifact's own vocabulary, the adjacent disciplines that
will read it, and the house grammar rules. a word that fits its definition can still collide.

---
---
---

# deets

## .what

a term can be correct alone and wrong in place. the three places it collides:

| collision source | example |
|---|---|
| **the same artifact** — a term already used there, with another sense | `budget` beside google ads' daily campaign budget, in the same functions |
| **an adjacent discipline** — the sense its experts already have | `rail` = the payments network (ach, card) to finance; `instrument` = the card itself; `wallet` = stored value to counsel |
| **the house grammar and tools** — hooks, reserved words, cli flags | `funding` is a gerund; `plan` collides with `--mode plan` |

## .why

- **a collision costs every reader, forever.** the word now means two things; each read pays to
  pick one
- **adjacent experts read the code too.** finance, legal, and the platform team have their own
  sense. a term they read differently produces wrong conclusions in reviews, audits, and contracts
- **some collisions carry real risk.** `wallet` in the code argues a stored-value position before
  counsel rules
- **a definition check alone passes all of these.** every rejected word above fit its definition

## .the test

for each candidate, run all three:

1. **artifact check** — search the artifact and its bounded context for the word and its stems.
   any hit with a different sense = collision
2. **neighbor check** — name the disciplines that will read it (finance, legal, the ad platform,
   ops). ask what the word means to each. any different sense = collision
3. **grammar check** — the house rules (gerund ban, blocklist, reserved cli words, symmetric pairs).
   any violation = collision

only a candidate that passes all three goes forward. record the rejected candidates and their
collisions in the term's evidence file.

## .examples

### the payment-terms search, as run

| candidate | check that failed | collision |
|---|---|---|
| rail | neighbor (finance) | the payments network |
| instrument | neighbor (finance) + artifact | the issued card |
| mechanism | definition | generic; says no fact |
| funding | grammar | gerund |
| budget | artifact | google ads daily budget |
| wallet | neighbor (legal) | stored value |
| plan | grammar | `--mode plan` |
| **payment terms** | — | passes all three; the bookkeeper's own phrase |

and its values: `postpaid` → **`aftpaid`**, to keep the symmetric `{3 chars}paid` family
(`prepaid`, `propaid`, `aftpaid`, `marpaid`).

## .enforcement

- a new term that shares a word with another sense in the same artifact = **blocker**
- a new term whose sense differs for an adjacent discipline that reads it = **blocker**
- a term proposal with no record of the rejected candidates = **nitpick**

## .see also

- `rule.require.domain-discovery-for-term-proposals` (architect) — discovery before a term lands
- `rule.require.persist-domain-term-evidence` (architect) — where the rejected candidates go
- `rule.forbid.term.addition.ambiguous` (architect) — the overload this check catches early
- `rule.prefer.symmetric-term-pairs` — term families keep one shape
