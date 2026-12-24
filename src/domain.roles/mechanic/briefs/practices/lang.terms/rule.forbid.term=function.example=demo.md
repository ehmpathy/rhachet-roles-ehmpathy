# rule.forbid.term=function.example=demo

a 👎/👍 demo for `rule.forbid.term=function`.

**👎 bad**
```ts
// helper function to compute the lesson total
const total = getLessonTotal({ lines });

// functional core: no side effects here
// this function sends the reminder email
// the build is functional again
```

**👍 good**
```ts
// transformer: compute the lesson total
const total = getLessonTotal({ lines });

// transformers only: no side effects here
// this communicator sends the reminder email
// the build works again
```
