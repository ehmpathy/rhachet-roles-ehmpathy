# define.structural-idempotency.demo.surf-school

a surf school reserves lessons: a `Surfer` takes a spot in a `LessonSlot` (an instructor, a time, a capacity). the app retries on a timeout, so every reserve request may arrive twice.

invariants: `[i1]` one lesson per surfer per slot · `[i2]` lessons in a slot ≤ its capacity.

## 1. reserve a lesson

### 👎 operational: a router keeps idempotency

```ts
// router: "already done?" checked in code, then a skip
const requestSeen = await daoRequestSeen.findByRequestId({ requestId });
if (requestSeen) return requestSeen.lesson;

const lesson = await daoLesson.insert({ surfer, slot });
await daoRequestSeen.insert({ requestId, lesson });
```

- two retries both read "not seen", both insert: kai has two lessons in one slot
- a crash between the two inserts: the retry reserves again
- the admin path that reserves a lesson never reads `daoRequestSeen`

### 👍 structural: the shape keeps it

```ts
// a declared end, keyed on natural identity: unique on (surfer, slot)
const lesson = await genLesson({ surfer, slot }, context);
```

storage refuses a twin; the findsert returns the lesson found. every caller, retry, and race converges on one lesson. no request id needed.

## 2. count the spots left

### 👎 imperative: a step on the current value

```ts
await decrementSlotSpotsLeft({ slot, by: 1 });
```

a replay takes two spots for one lesson; a cancel that replays gives back two.

### 👍 declarative: derive from keyed records

```ts
const spotsLeft = slot.capacity - (await getAllLessons({ by: { slot } }, context)).length;
```

naught to stack: the count is a read over lessons, and each lesson exists once. `[i2]` is kept at the write, where storage counts and inserts in one transaction.

## 3. an `operational.guard`, on top of the structure

```ts
// 👍 guard: an accident the structure should make impossible; fails loud
const lessons = await getAllLessons({ by: { slot } }, context);
if (lessons.length > slot.capacity)
  MalfunctionError.throw('slot over capacity', { slot, lessons: lessons.length });
```

it should never fire. if it does, the transaction that keeps `[i2]` has a hole, and the on-call engineer learns of it today, not from two surfers with one board.

```ts
// 👎 a router in a guard's place: the accident becomes a quiet path
if (lessons.length > slot.capacity) return;
```

## 4. an `operational.router`, for a case the domain intends

```ts
// 👍 router: a minor is an intended case; send it down the consent path
const consentRequired = await daoSurfer.getConsentRequired({ surfer, on: slot.date });
if (consentRequired === 'PARENT') return genConsentAsked({ surfer, slot }, context);
return genLesson({ surfer, slot }, context);
```

naught is wrong when it fires. each path is structurally idempotent alone: `genConsentAsked` and `genLesson` are both keyed on (surfer, slot).

```ts
// 👎 a guard in a router's place: an intended case thrown as an error
if (consentRequired === 'PARENT') throw new ConstraintError('surfer is a minor');
```

the caller must catch it to ask for consent, and can no longer tell a minor from a defect.

## 5. an act on the world: the confirmation sms

```ts
// 👎 a router keeps the send once
if (!lesson.confirmationSent) await context.sdkSms.send({ to, text });
```

```ts
// 👎 a keyed record, written after the send
const smsFound = await daoSms.findByUnique({ exid });
if (smsFound) return smsFound;
const sent = await context.sdkSms.sendMessage({ to, text });
return daoSms.upsert({ sms: new Sms({ exid, to, text, senderRef: sent.ref }) });
```

two calls at once both find none, and both send. a crash after the send leaves no record: the retry sends again, and naught shows that the first went out (`rule.forbid.steps-before-their-record`).

the typical vendor keeps no unique key for us. so our own storage keeps it: an `Sms` domain object, unique on a key the caller assigns (`exid`), with a nullable ref to the vendor's message (`senderRef`, null until sent).

```ts
// 👍 the caller: a declared end, no branch
await genSmsSent({ exid: `lesson-confirmation:${lesson.uuid}`, to, text }, context);
```

```ts
// 👍 genSmsSent: the converger, where the declared end becomes a step
export const genSmsSent = async (input: { exid: string; to: string; text: string }, context) => {
  // findsert our record; storage refuses a twin by its unique key
  const sms = await daoSms.findsert({ sms: new Sms({ ...input, senderRef: null }) }, context);

  // router: the vendor already has it, so the end is reached
  if (sms.senderRef) return sms;

  // the one imperative step, then record its outcome
  const sent = await context.sdkSms.sendMessage({ to: sms.to, text: sms.text });
  return daoSms.upsert({ sms: sms.clone({ senderRef: sent.ref }) }, context);
};
```

`daoSms` is imported: we alone declare it. `context` carries what is scoped to the call trail: the db connection the dao reads, and the vendor's sdk (`rule.forbid.imports-via-context`, mechanic).

the tactics, and this composition in full: `catalog.of=tactic.converger._` (`.example=positive.sms-via-own-record`). what this is:

- **structural idempotency, via a unique key and a ref** — the key says which act; the ref says whether it landed. the router below keeps naught: it reads what the structure recorded
- **structural where we own the storage** — one `Sms` per `exid`, by unique key. every caller, retry, and replay lands on one record
- **a router in the converger** — `if (sms.senderRef) return sms` is an `operational.router`: a retry is a case the domain intends, and the path it picks is "the end is reached". it reads the **recorded outcome** of the act (the vendor's ref). so a crash between the findsert and the send drops naught: the retry finds `senderRef` null, and sends
- **one converger** — the declared end becomes a step here, once per remote act. `sdkSms` stays a raw communicator: it sends, and knows no dao. callers above declare the end and never branch
- **the window left** — a crash after the send and before the upsert: the retry sends again. the sms is "at least once" inside that one window. where a vendor takes an idempotency key, pass it `sms.exid` and the window closes; where it does not, declare the window as an assumption

```ts
// 👎 the same branch, in each caller, on a flag
if (!lesson.confirmationSentAt) await context.sdkSms.sendMessage({ to, text });
```

each caller must repeat it, the next caller skips it, and no unique key stands behind it.

## .the summary

| construct | in the surf school | verdict |
|---|---|---|
| structural | `genLesson` unique on (surfer, slot) | the floor |
| `operational.guard` | throw when a slot is over capacity | welcome on top; fails loud |
| `operational.router` | minors go down the consent path | welcome for intended cases |
| router as idempotency | `if (requestSeen) return` | forbidden |
| the step before its record | find, send, then record | forbidden: two calls both send; a crash leaves no trace |
| structural, via a unique key and a ref: the converger | `genSmsSent`: findsert by `exid`, `if (sms.senderRef) return`, send, upsert the ref | the typical path. the key and the ref keep the idempotency; the router only reads them |
| router as guard | `if (overCapacity) return` | forbidden |
| guard as router | throw on a minor | forbidden |

## .see also

- `define.structural-idempotency` — the objective
- `define.operational.guard-vs-router` — the two constructs
- `rule.forbid.operational-idempotency` · `rule.forbid.imperative-escalations` — the rules these examples break and keep
