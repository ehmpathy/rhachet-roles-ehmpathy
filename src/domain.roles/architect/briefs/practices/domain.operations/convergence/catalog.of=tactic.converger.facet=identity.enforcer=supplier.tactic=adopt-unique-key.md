# catalog.of=tactic.converger.facet=identity.enforcer=supplier.tactic=adopt-unique-key

a member of `catalog.of=tactic.converger._`. facet `identity`: what names the resource, so a second apply knows it. enforcer `supplier`: the supplier keeps the name. the peer of `tactic=assign-exid`.

## .the move

declare the supplier's unique key on our declared shape of the resource (`static unique`), and make every compare by that key alone. never by the primary key: it is unknown until the create lands.

## .why

the supplier already says which resource is which. a second identity of ours beside it is one more fact to keep in step.

## .in our tools

- `DeclaredAwsIamRole`: `static unique = ['name']`; the cloud refuses a second role by that name
- `DeclaredPaymentsCustomer`: `static unique = ['email']`, a key we chose; the vendor lets us search by it, and does not refuse a twin. so its create owes an exclusion: `tactic=exclude-via-idempotency-key`

## .the failure it prevents

a compare by an attribute that is not unique: two resources fit, and the converger updates whichever came first. more than one found by the unique key is an accident: fail loud.

## .relations

- `tactic=get-from-supplier` — the read made by this key
- `tactic=exclude-via-idempotency-key` — the exclusion, where the supplier does not enforce the key
- `pattern=unique-constraint-on-natural-key` (domain.transactions) — the move at the write
