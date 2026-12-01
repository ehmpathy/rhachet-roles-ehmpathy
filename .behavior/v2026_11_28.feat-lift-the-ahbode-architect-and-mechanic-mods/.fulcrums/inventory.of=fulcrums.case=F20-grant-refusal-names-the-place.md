# F20 · the human-grant refusal names the place it guards, not a grant it may not find

## .the fork

`refuse_if_human_grant` (house code in `claude.tools/output.sh`, which this pr extends to `mvsafe.batch` and `lines.slice`) refused every write under `.meter/` or `.branch/.bind/` with words that claimed the path has a human's grant. the 5.3 peer lane `enroll-verif-snapshot-blemishes` showed the claim is false for a forged dir or a link into `.meter`: no grant is there, and a crew sent to find one finds none. the lane `enroll-verif-test-intent` then flagged the reword as a change to 11 extant snapshot entries in a pr that lifts files word for word.

- (a) revert to the extant words; the 11 snaps stay as they were
- (b) keep the reword; record it here and in the pr

## .taken: (b)

- the guard refuses by place, so the message now says the place: `<path> lies under .meter/ or .branch/.bind/, where a human's grants live; no file tool may write there`. true for a grant file, a forged dir, and a link alike
- every behavior assertion in `refuse-human-grant.integration.test.ts` is unchanged and green: exit 2, the stamp untouched, `ConstraintError` on both streams. only the pinned words moved; the snaps were regenerated and read line by line
- the word-for-word bound covers the lifted ahbode files; `output.sh` is this repo's own, and its guard is already in this pr's scope (`[t12]`–`[t14]` add `mvsafe.batch`, `lines.slice`, and `sedreplace`)

## .rework: clean

a two-line revert in `output.sh` and one resnap.

## .confidence: 85%

the reword fixes a message a peer lane named false; the 15% is whether a reviewer prefers the pr stay strictly a lift.

## .where

`src/domain.roles/mechanic/skills/claude.tools/output.sh` (`refuse_if_human_grant`); `__snapshots__/refuse-human-grant.integration.test.ts.snap`

## .verdict

best-guess; raised at the 5.3 peer review (`enroll-verif-test-intent` blocker.1), disputed; named in the pr body.
