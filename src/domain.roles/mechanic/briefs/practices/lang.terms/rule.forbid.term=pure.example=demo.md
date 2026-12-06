# rule.forbid.term=pure.example=demo

a 👎/👍 demo for `rule.forbid.term=pure`.

**👎 bad**
```ts
// pure: compute the lesson total from its lines
const total = getLessonTotal({ lines });

// impure: write the lesson to the database
// keep the core pure; push side effects to the edge
// the reef report is pure typescript
```

**👍 good**
```ts
// transformer: compute the lesson total from its lines
const total = getLessonTotal({ lines });

// communicator: write the lesson to the database
// keep side effects out of the core; push them to the edge
// the reef report is plain typescript
```
