# blueprint: lesson cost

a blueprint with balanced twins and no `## facts` table.

## flow

- getOneLessonCostExpected reads the lesson plan
- getOneLessonCostDetected reads the lesson log

domain.operations.lint: keep getOneLessonCostExpected — a keep never excuses an absent facts table
