# F13 — the link hop limit is removed

- found in the 5.1 peer round: a reviewer asks for a test of the hop limit in `asRealPathOfWrite`. the test showed the limit is dead code
- fork: (a) keep the limit as a guard · (b) remove it
- taken: (b). every link of a loop exists, and a chain of absent targets past 40 links fails in the kernel with ELOOP at the first read, before the walk counts a hop. a chain of 45 links to an absent target threw ELOOP in the run, never the limit. the ELOOP surfaces, since only an absent path is expected
- rework: clean — the guard is one counter and one throw in one leaf
- confidence: 85%
- where: `src/.test/asRealPathOfWrite.ts`
- verdict: open
