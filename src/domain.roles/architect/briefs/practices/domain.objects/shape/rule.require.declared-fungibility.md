# tldr

## severity: blocker

every stored value — a credit, a balance, an allowance, a voucher, a quota — declares what it may be
spent on.

whether a unit of value can pay for any use is policy, not a code detail. leave it undeclared and
the code decides the policy by accident.

---
---
---

# deets

## .what

a store of value carries an **intendedFor**: the scope of uses it may pay for, as a taxonomy path.

- a purchase, grant, or allocation declares it at mint time
- a draw spends only value whose `intendedFor` covers the use (a prefix test)
- every balance read is per `intendedFor`

## .why

- **fungibility is a business decision.** "can credit bought for lessons pay for a board rental?" is a
  product, price, and legal call. undeclared, the first draw query answers it
- **the default drifts to "all".** a balance summed with no scope makes every unit fungible across
  every use, from the first line of code
- **refunds and promos need the scope.** a promo credit for one use, a refund of credit bought
  for one purpose — each needs to know what the value was for
- **retrofits are expensive.** to add the scope after the fact, you must guess it for every extant
  record

## .the test

for each store of value: **"could a unit minted for use A be drawn for use B?"** if the code cannot
answer from a field on the record, the fungibility is undeclared.

## .how

1. add `intendedFor` (a taxonomy path, e.g. `school.lessons.group`) to every value record at mint
2. the draw rule: a record covers a use when its `intendedFor` is a prefix of the use's path
3. the balance report groups by `intendedFor`
4. whether broad scopes (all uses) are sold at all is a product call — record it as an open
   question, not a default

## .examples

### 👎 bad — fungibility by accident

```
SurfCreditLedgerRecordOfTransactionEvent   kind, amount, evidence[]
balance = sum of every record for the surfer            ← any credit pays for any use
```

### 👍 good — declared at mint, honored at draw

```
SurfCreditLedgerRecordOfTransactionEvent   kind, amount, intendedFor, evidence[]
  intendedFor = 'school.lessons.group'
a group lesson draw spends only credit whose intendedFor covers group lessons
balance report = per intendedFor
```

## .enforcement

- a store of value with no declared scope of use = **blocker**
- a draw that ignores the scope = **blocker**

## .see also

- `rule.require.cardinality-before-name` — the same prefix rule picks scoped values
- `rule.require.double-entry-ledger` (domain.transactions) — the records this field rides on

scope of use also shapes the legal read of a balance; where a balance may count as stored value,
ask counsel before the scope is set.
