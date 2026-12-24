# rule.forbid.svc-contract-admits-ambiguous-intent

> **no svc contract may admit a payload that parses and still reads two ways.**

| ⛔ forbidden | ✅ instead |
|---|---|
| an optional field whose absence means a choice | a required field, or a closed union that names the case |
| two fields that can each express one choice | one field per choice |
| a free string for a choice from a closed set | an enum |
| overlapped union members | a discriminated union |
| a runtime check that refuses "ambiguous" payloads the shape let through | close the shape, so the payload cannot be written |

test: **write the most ambiguous payload the contract accepts. does it parse?** yes → forbidden.

blocker: a contract that admits a payload with two readings · a runtime ambiguity check in place of a closed shape.

⇒ peer: `rule.require.svc-contract-makes-ambiguous-intent-unrepresentable` · root:
`define.layer-ownership.app-gateway-svc`

---

written by human + beaver 🦫
