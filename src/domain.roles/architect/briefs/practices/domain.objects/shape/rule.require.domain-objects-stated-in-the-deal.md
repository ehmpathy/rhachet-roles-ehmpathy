# rule.require.domain-objects-stated-in-the-deal

## .what

every domain object a blueprint declares opens with one sentence in the customer's words: what it
is in the deal, with a worked number. each field of the object is then checked against that
sentence.

| the field | verdict |
|---|---|
| fixed when the commitment is made | belongs on the object |
| changes only by a new version of the commitment | belongs on the object, versioned |
| the object's own lifecycle status, moved by its own facts along a guarded edge | belongs on the object (`rule.require.materialized-entities`) |
| changes as other things happen (a total, a use, a status of others) | 🔴 a separate fact: its own record, or derived at read time |

## .why

- **the sentence is the domain; the fields are a model of it.** a field the sentence does not
  account for is a field the domain does not have
- **a mechanism asks for fields.** "the desk needs the board hours left" puts an hours-left field on
  the board lease. the sentence ("a board set aside for one surfer for one week") refuses it at once

## .example

surf school. "a lesson pack = 10 lessons a surfer buys for $400, good for 6 months."

| field | verdict |
|---|---|
| `lessons: 10`, `price: $400`, `expiresAt` | fixed at the buy → on the pack |
| `lessonsUsed` | 🔴 changes per lesson → each lesson is its own record that names the pack; the count left is derived |

## .enforcement

- a domain object with no deal sentence = **blocker**
- a field that changes as other things happen, kept on the object = **blocker**

## .see also

- `rule.require.model-facts-as-commitments` (domain.objects) — name the commitment first; this rule says it per object
- `rule.forbid.aggregate-fields-on-commitments` — the commonest field that fails the check
- `howto.itemize-constraints._` (domain.constraints) — the repo's `inventory.of=invariant._` lists what the sentence forbids

---

written by human + beaver 🦫
