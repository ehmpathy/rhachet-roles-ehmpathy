# tldr

## severity: blocker

an unknown is not a value. when a read fails, the operation that depends on it changes no state:
it alarms, and the next run retries. never coerce the failure into a worst case (null → 0, unknown
→ exhausted) and act on it.

---
---
---

# deets

## .what

a decision operation reads facts, then acts: pause, enable, charge, refund, release, record. when a
read it depends on fails — a service down, a call timed out, a feed stale — the operation has no
answer, so it takes no action on that unit this run.

| on a failed read, the operation | verdict |
|---|---|
| leaves the unit's state as it is; alarms; retries next run | ✅ no-op |
| refuses a state change it would otherwise make | ✅ no-op — a refusal takes no action |
| acts as if the read had returned a value | ❌ action on a failed read |
| records success for a write that failed | ❌ a false record |

## .why

- **one fault becomes many.** an operation that acts on every unit it cannot read turns one
  dependency outage into every unit changed at once
- **the action is a lie.** it records a fact ("out of funds") nobody observed
- **recovery costs more.** an act on a failed read must be found and undone later; a no-op leaves
  no residue, and the next good run decides on real facts
- **a cautious act is still an act.** to pause every unit on an unknown protects one ledger while
  it spends another — the customer's uptime and trust. a guard that refuses its own gated change on
  a fault takes no action, and stays correct (`rule.forbid.guards-that-open-on-their-own-failure`,
  architect)

## .the test

for each decision operation: "if this read fails, what does the unit look like after this run?"
unchanged, plus an alarm → ✅. changed → ❌: make the change conditional on a successful read.

## .the residual exposure — name it

a no-op is not free: while the read fails, the old state persists, and that can cost money. bound
it with a limit that applies without the read (a daily cap, a hard cap set while the read last
worked); surface it with an alarm that escalates with the outage's age; write the bound down beside
the operation, so the tradeoff is a decision, not an accident.

## .demo

### 👎 a failed read pauses every surfer's lessons

```ts
const balance = await sdkPacks.getOneBalance({ of: { surfer } }).catch(() => null);
const lessonsLeft = balance ? getLessonsLeft({ of: { balance } }) : 0; // failure becomes zero
if (lessonsLeft <= 0) await setLessonsPaused({ of: { surfer } });       // acts on a lie
```

### 👍 a failed read is a no-op with an alarm

```ts
const balance = await sdkPacks.getOneBalance({ of: { surfer } }); // throws on failure
const decision = getOneStopDecision({ of: { balance } });
await setStopDecision({ of: { surfer }, with: { decision } });
// the per-surfer loop catches only the read failure, alarms, and moves on — no write
```

## .enforcement

- an operation that changes a unit's state after a read it depends on failed = **blocker**
- a failure coerced to a worst-case value that then drives an act = **blocker**
- a write failure recorded as success = **blocker**
- a no-op with no alarm = **blocker** — a silent no-op hides the failure (`rule.forbid.failhide`)
- a no-op with no named bound on its residual exposure = **nitpick**

## .see also

- `rule.forbid.failhide` (mechanic) — a swallowed failure; this rule: a failure turned into an act. both bar a silent failure
- `rule.require.failfast` (mechanic) — fail loud; here loud via the alarm, without action
- `rule.forbid.guards-that-open-on-their-own-failure` (architect) — the guard's twin: a fault refuses the gated change, never opens it
- `rule.require.idempotent-procedures` (mechanic) — why the retry next run is safe

---

written by human + beaver 🦫
