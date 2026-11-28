# blueprint: lesson prices (the fix)

## ops

| op | contract |
|---|---|
| `getOneLessonCost` | `({ of: { instructor }, over: { range } })` → spend ÷ lessons |
| `getOneLessonCostExpected` | `({ of: { instructor }, at })` → picks the latest final days before `at`, privately; calls `getOneLessonCost` |
| `getOneLessonCostDetected` | `({ of: { instructor }, at })` → picks the final days that contain `at`, privately; calls `getOneLessonCost` |
| `getOneLessonPriceExpected` | `getOneLessonCostExpected` → + margin |
| `getOneLessonPriceDetected` | `getOneLessonCostDetected` → + margin |
| `cronCheckLessonMargin` | reads `getOneLessonCostExpected`, judges the margin |
| `cronDriveCostGuard` | reads `getOneLessonCostExpected` as its baseline, and `getOneLessonCost` over the newest days |

## facts

| fact | its one op | inputs | rests on | readers |
|---|---|---|---|---|
| the lesson cost over given days | `getOneLessonCost` | `{ of: { instructor }, over: { range } }` | the range passed | the two twins below, the cost guard |
| the lesson cost expected | `getOneLessonCostExpected` | `{ of: { instructor }, at }` | the latest final days before `at` | the expected price, the margin check, the cost guard |
| the lesson cost detected | `getOneLessonCostDetected` | `{ of: { instructor }, at }` | the final days that contain `at` | the detected price |
| the lesson price expected | `getOneLessonPriceExpected` | `{ of: { instructor }, at }` | the lesson cost expected + margin | the school |
| the lesson price detected | `getOneLessonPriceDetected` | `{ of: { instructor }, at }` | the lesson cost detected + margin | the school |
