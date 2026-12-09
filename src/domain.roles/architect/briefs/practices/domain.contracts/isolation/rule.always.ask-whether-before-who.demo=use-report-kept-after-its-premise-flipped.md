# demo.ask-whether-before-who — a use report kept after its premise flipped

law: `rule.always.ask-whether-before-who` · `define.invariant.boundary.carries-commitments-only`

## 👎 bad

a surf school leases 20 board-hours to the rental shack. the first design draws the lease down by
rentals opened, so svc-payments must know how many rentals the shack opened. a later round changes
the draw: it now counts hours used, not rentals. the shack's use is now its own business, yet the
design keeps a use report, shack → school, so svc-payments can record the draw.

the reason on record: "calls run one way, shack → school". the shape of the call justifies the
call. the premise under the report (the school counts rentals) flipped, and no one asked whether
the report should still cross.

## 👍 good

the whether question, asked of the inherited crossover: can the school meet its requirement if the
shack's use stays in the shack? yes. the school needs the grant, the return, and any revoke.
consumed = granted − returned, computed from its own facts. the use report is deleted, and with it
the call, its payload, and its failure modes.

## .the lesson

- shape ("the call runs one way", "the name passes", "the type is an enum") grades a crossover that
  already exists; it never explains why the crossover should exist
- a crossover built by an earlier round is re-asked whether each time its premise flips

---

written by human + beaver 🦫
