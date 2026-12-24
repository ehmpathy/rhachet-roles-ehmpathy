# define.abstraction.level=_.example=negative.a-shared-body-taken-for-a-frame

a zoom-in of `define.abstraction._`: the common mistake between the two levels. surf school, invented.

## .the case

the school emails a lesson confirmation and a rental receipt. the two operations look alike, so an author "adds a frame":

```ts
// 👎 one body, a flag per case
const sendDocument = async (
  input: { document: Lesson | Rental; kind: 'CONFIRMATION' | 'RECEIPT' },
  context,
) => {
  const subject = input.kind === 'CONFIRMATION' ? asLessonSubject(input.document) : asRentalSubject(input.document);
  const body = input.kind === 'CONFIRMATION' ? asLessonBody(input.document) : asRentalBody(input.document);
  await context.sdkEmail.send({ to: input.document.surfer.email, subject, body });
};
```

a third case, a waiver reminder with a link and no surfer email on the document, adds a third arm to each switch and an optional field.

## .why it is not a frame

| the test of a frame | here |
|---|---|
| can you list its suppliables? | no. the places a case differs are arms of a switch inside one body |
| can you list its constraints? | no. what is the same for every case is whatever the body does today |
| does it stay unchanged when an instance is added? | no. every new case edits it |
| does an instance supply its suppliables, and add none? | no. the third case adds a field |
| what does it share? | code |

it is a shape: one contract, `sendDocument`, that stands for no one concept. it is a wrong abstraction (`rule.prefer.wet-over-dry`, mechanic).

## .the same pattern, as a frame

the pattern across the three: *a message to one party about one object*. as a frame it shares no body. it names suppliables, and each case supplies them with its own shapes:

| suppliable | kind | confirmation | receipt | waiver reminder |
|---|---|---|---|---|
| the recipient | contract | `getOneLessonRecipient` | `getOneRentalRecipient` | `getOneWaiverRecipient` |
| the message | contract | `asLessonConfirmation` | `asRentalReceipt` | `asWaiverReminder` |
| the sent message | contract | `genLessonConfirmationSent` | `genRentalReceiptSent` | `genWaiverReminderSent` |

its constraints, the same for every instance: the third suppliable is a `gen`, so a retry finds the message already sent and sends no second one; the recipient comes from a contract, never from the document's fields. the third case fits with no change to the first two.

each suppliable is itself an instance of the verb frame (`get` · `set` · `gen` · `del`, with `as*` for a cast). `sendDocument` fit none of them: that misfit was the first sign.

## .the tell

| a shared body | a frame |
|---|---|
| a new case edits it | a new case adds files beside it |
| differences are flags and optional fields | differences are what each instance supplies |
| named for no concept (`sendDocument`) | named for the pattern; each instance named for its concept |

## .see also

- `define.abstraction.level=frame._` — `.what a frame is not`
- `rule.forbid.unframed-repeat-patterns` — a frame patched with a flag per instance
- `catalog.of=tactic.abstraction.level=frame.verb=set.tactic=convention` — the verb prefixes that `sendDocument` fit none of
- `rule.prefer.wet-over-dry` (mechanic)
