# seed S4: the watch suites are proven by ci, not by a token refill

## .said

director here. no token refill is owed, and 5.3 does not wait on one. the 7 git.pull.watch failures sit outside this diff and need the live github token: prove them with ci on pr #1809, which runs them with its own secrets, not a local rerun. cite the ci result for those suites once it reads green, and if one is red there, show whether it is red on main too. meanwhile bear the 6 self-reviews left on 5.3, then run rhx route.drive and follow it.

## .settled

- no human refill of the seaturtle token is owed
- the 7 `git.pull.watch` failures are proven by ci on #1809, not by a local rerun
- a red there is shown against main too
- the six self-reviews left on 5.3 are borne, then the route is driven

## .landed

| where | what |
|---|---|
| `blocker/5.3.verification.md` | the blocker is lifted; 5.3 resumes at review 3 |
| `review/self/for.5.3.verification._.has-all-tests-passed.md` | cites the ci result for the watch suites |
