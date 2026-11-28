# tldr

## severity: blocker

name kin subdomains with one shared category prefix, so they sort side by side. the name tree and
the directory tree then match: one prefix, one folder, one subtree.

after the context's subject prefix, the next word is the category. every name in that category
carries it. a reader who knows the category finds every kin by its prefix alone.

---
---
---

# deets

## .what

```
{subject}{category}{facet}{noun}
SurfSchool Lesson   Seats  ReportOfAvailable
```

- **subject**: the product or bounded-context prefix, qualified to every reader
- **category**: the primary domain noun that a set of subdomains is about (`Lesson`, `Rental`,
  `Payment`)
- **facet + noun**: what this one name carries within the category

the folder mirrors the prefix. `SurfSchoolLesson*` lives under `lesson/`. a name outside its
category's folder, or a folder outside its name's category, is a defect.

## .why

- **navigate by prefix.** a sorted list, an autocomplete, or a `grep Lesson` shows the whole
  category in one block. no reader has to know a stray name in advance
- **concepts sit together.** a category is a mental model. when its names are adjacent, the model
  is visible at a glance
- **strays reveal themselves.** a name that breaks the prefix (`Waitlist` among `Lesson*`) either
  belongs to another category or names its object wrong. both are worth a look
- **one tree, two views.** name tree = directory tree, so a reader who learns one has learned both

## .the test

1. sort every name in the bounded context. **does each category land in one contiguous block?**
2. pick any category. **does one folder contain every name with that prefix, and no other?**
3. pick any name with no category prefix. **is it truly a category of its own, or a stray?**

any no → rename or regroup.

## .the caveat — the category must be true

the prefix is a fact about the object, not a label for convenience. a gift card that pays for
lessons AND rentals is not `LessonGiftCard`; it is a payment instrument, so `PaymentGiftCard`. if
the category noun misstates what the object is, find the category's true word for it, or move the
object to the category it belongs to.

## .examples

### 👎 bad — one category, scattered prefixes

```
SurfSchoolLessonSlot
SurfSchoolLessonRoster
SurfSchoolWaitlist          ← a lesson facet, sorts away from it
SurfSchoolSignup            ← same
SurfSchoolSeatsLeft         ← a lesson read, no category
```

### 👍 good — one category, one prefix, one folder

```
SurfSchoolLesson…           lesson/
├── Slot                    ├── slot/
├── Roster                  ├── roster/
├── Waitlist                ├── waitlist/
└── SeatsReportOfAvailable  └── seats/

SurfSchoolRental…           rental/
├── Board                   ├── board/
└── Wetsuit                 └── wetsuit/

SurfSchoolPayment…          payment/
├── GiftCard                ├── gift-card/
└── Refund                  └── refund/
```

## .scope

- domain objects, persisted tables, events, cross-service contracts
- operations within a bounded context: the category stays right after the verb
  (`getOneLessonSeatsAvailable`, `genLessonWaitlistEntry`), so ops cluster by category too
- the folders that contain them

## .enforcement

- a name that belongs to a category but lacks its prefix = **blocker**
- a name and its folder in different categories = **blocker**
- a category prefix that misstates the object (the caveat) = **blocker**
- a category with one member, where a kin category already fits = **nitpick**

## .see also

- `rule.require.names-qualified-to-the-ecosystem`: the subject that precedes the category
- `rule.require.subdomains-clustered-by-primary-noun`: the folder twin of this rule
- `rule.require.treestruct` (mechanic): `[verb][...noun]` and `[...noun][state]` orders
- `rule.require.order.noun_adj` (mechanic): noun first, so prefixes group
- `rule.require.term-collision-check`: review each category word
