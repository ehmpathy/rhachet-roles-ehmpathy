# blueprint: lesson prices (the defect, scrubbed)

## ops

| op | contract |
|---|---|
| `getOneLessonCostSampleRange` | `({ at })` → the latest final days |
| `getOneDetectedLessonCost` | `({ of: { instructor }, over: { range } })` → spend ÷ lessons |
| `getOneLessonPriceExpected` | `getOneLessonCostSampleRange` → `getOneDetectedLessonCost` → + margin |
| `getOneLessonPriceDetected` | picks the final days that contain the lesson, measures spend ÷ lessons inline, + margin |
| `cronCheckLessonMargin` | `getOneLessonCostSampleRange` → `getOneDetectedLessonCost` → judge the margin |
| `cronDriveCostGuard` | `getOneLessonCostSampleRange` → `getOneDetectedLessonCost` → compare to the newest days |

## facts

| fact | its one op | inputs | rests on | readers |
|---|---|---|---|---|
| the lesson price expected | `getOneLessonPriceExpected` | `{ of: { instructor }, at }` | the latest final days | the school |
| the lesson price detected | `getOneLessonPriceDetected` | `{ of: { instructor }, on: { lesson } }` | the final days that contain the lesson | the school |
