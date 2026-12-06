# catalog.of=term-kind.term=procedure

## .what

`procedure` is the genus: a named unit of code a caller invokes, by the `(input, context)` contract. every procedure is one of three kinds; name the kind where you know it.

```
procedure
├─ operation   a domain operation: what the domain does
│  ├─ by effect
│  │  ├─ declarative   names an end; a re-run converges
│  │  └─ imperative    names a step; a re-run escalates
│  └─ by grain
│     ├─ transformer   computes; no side effects
│     ├─ communicator  commutes; the i/o boundary
│     └─ orchestrator  composes named operations
├─ command     an entry an actor invokes by name: a cli command, an rhx skill
└─ endpoint    an entry a contract exposes over the network: an api route, a lambda handler
```

## .why a hierarchy

- **one genus, no gap** — every unit of code is a procedure, so a writer never needs `function` (`rule.forbid.term=function`)
- **each kind owes its own contract** — an operation keeps a domain invariant; a command answers an actor with exit codes and output; an endpoint answers a peer with a status and a shape
- **the axes stay orthogonal** — effect (declarative / imperative) and grain (transformer / communicator / orchestrator) both sort operations; neither implies the other. an orchestrator can be declarative; the leaf communicator is where the one imperative step may live

## .the test

name the procedure in one word. three questions settle it:

1. does an actor invoke it by name, at a prompt or a skill? → `command`
2. does a peer reach it over the network? → `endpoint`
3. else → `operation`; then say its effect and its grain where it matters

## .scope

- `command` here is the entry an actor invokes. a command **message** on a bus is a different sense, forbidden on its own (`rule.forbid.command-messages`, architect)
- `procedure` here is a unit of code, not a stored procedure in a database; say `stored procedure` for that

## .enforcement

- `function` for a unit of code = **blocker** (`rule.forbid.term=function`)
- a kind named where another fits (a cli entry called an endpoint) = **nitpick**

## .see also

- `rule.forbid.term=function` — the ban this catalog cures
- `define.domain-operation-grains` (architect) — the grains, in full
- `philosophy.declarative-converges-imperative-escalates` (architect) — the effect axis, in full
- `rule.prefer.converge-escalate` — the term pair of the effect axis
- `rule.require.input-context-pattern` — the contract every procedure keeps
