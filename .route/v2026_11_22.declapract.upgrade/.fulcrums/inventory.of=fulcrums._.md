# fulcrums

| case | title | rework | status | confidence |
|---|---|---|---|---|
| F1 | useCase → rhachet-roles-package, self-dep → link:. | clean | settled by driver | 85% |
| F2 | package.json `"private": false` (repo stays public + publishable) | clean | settled by driver | 95% |
| F3 | cycle gate on owned code; practice scope fix dispatched (#832) | clean | settled by driver | 85% |
| F4 | live-brain suites gated off the default globs; acceptance keyrack in org default mode | clean | settled by driver | 90% |
| F5 | timestamp hook: practice copy under its lock wins over main's evolved hook; main's test adapts | clean | settled by director | 80% |

F1, F2 (useCase, `private`) and F3 (cycles) did not ship from this route: main carries #1388's choices for them, and this route's pr keeps only what #1388 lacked.
