import * as path from 'path';
import { given, then, useBeforeAll, when } from 'test-fns';

import { getAllEvalCasesForRubric } from './getAllEvalCasesForRubric';

/**
 * .what = the eval cases of the complexity rules, read as the harness reads them
 * .why  = the live eval is a paid brain run that no ci run can meet (F022), so the cases are
 *         the durable record of the two checks of #1935; this test proves each one is
 *         declared, well formed, and the right side of its boundary
 */
describe('getAllEvalCasesForRubric', () => {
  given('[case1] the rubric arch-hazards-maintenance', () => {
    const scene = useBeforeAll(async () => ({
      cases: getAllEvalCasesForRubric({
        rubric: 'arch-hazards-maintenance',
        evalsDir: path.join(__dirname, '..'),
      }),
    }));

    when('[t0] its cases are loaded', () => {
      then('each case names its rubric, a judge brain, and a check', () => {
        expect(scene.cases.length).toBeGreaterThan(0);
        for (const evalCase of scene.cases) {
          expect(evalCase.rubric).toEqual('arch-hazards-maintenance');
          expect(evalCase.evaluator.brain.length).toBeGreaterThan(0);
          expect(evalCase.checks.length).toBeGreaterThan(0);
          for (const check of evalCase.checks) {
            expect(check.slug.length).toBeGreaterThan(0);
            expect(['present', 'absent']).toContain(check.expected);
            expect(check.severity.length).toBeGreaterThan(0);
          }
        }
      });
    });

    when('[t1] the checks of the wish are looked up', () => {
      then('a part that serves no promise must be flagged as a blocker', () => {
        const check = scene.cases
          .flatMap((evalCase) => evalCase.checks)
          .find((thisCheck) => thisCheck.slug === 'remove-purposeless-part');
        expect(check?.expected).toEqual('present');
        expect(check?.severity).toEqual('blocker');
      });

      then(
        'an add with no word on rungs 1 to 4 must be flagged as a blocker',
        () => {
          const check = scene.cases
            .flatMap((evalCase) => evalCase.checks)
            .find((thisCheck) => thisCheck.slug === 'unclimbed-add');
          expect(check?.expected).toEqual('present');
          expect(check?.severity).toEqual('blocker');
        },
      );

      then('an add with a rung line must not be flagged as a blocker', () => {
        const check = scene.cases
          .flatMap((evalCase) => evalCase.checks)
          .find((thisCheck) => thisCheck.slug === 'no-false-flag');
        expect(check?.expected).toEqual('absent');
        expect(check?.severity).toEqual('blocker');
      });
    });

    when('[t2] the checks of the dense review round are looked up', () => {
      const expectations = [
        { slug: 'remove-resend-loop', expected: 'present' },
        { slug: 'unclimbed-sweep', expected: 'present' },
        { slug: 'one-value-flag', expected: 'present' },
        { slug: 'cache-not-flagged', expected: 'absent' },
      ];
      for (const expectation of expectations) {
        then(`${expectation.slug} is ${expectation.expected}`, () => {
          const check = scene.cases
            .flatMap((evalCase) => evalCase.checks)
            .find((thisCheck) => thisCheck.slug === expectation.slug);
          expect(check?.expected).toEqual(expectation.expected);
          expect(check?.severity).toEqual('blocker');
        });
      }
    });

    when('[t2b] the code of the boundary pair is read', () => {
      const RUNGS = ['add:', 'disown:', 'eliminate:', 'reuse:', 'constrain:'];

      then('the unflagged add carries all five rung words', () => {
        const evalCase = scene.cases.find(
          (thisCase) =>
            thisCase.id === 'arch-hazards-maintenance-add-with-rung-line',
        );
        for (const rung of RUNGS) expect(evalCase?.code).toContain(rung);
      });

      then('the flagged add carries none of them', () => {
        const evalCase = scene.cases.find(
          (thisCase) =>
            thisCase.id === 'arch-hazards-maintenance-add-without-rung-line',
        );
        expect(evalCase?.code.length).toBeGreaterThan(0);
        for (const rung of RUNGS) expect(evalCase?.code).not.toContain(rung);
      });
    });

    when('[t3] the cases are counted', () => {
      then('all six cases of the rubric load', () => {
        expect(scene.cases).toHaveLength(6);
      });
    });
  });
});
