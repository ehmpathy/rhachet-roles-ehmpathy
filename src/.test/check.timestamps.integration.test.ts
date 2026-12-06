import * as path from 'path';
import { given, then, useBeforeAll, when } from 'test-fns';

import { genStagedRepo } from './genStagedRepo';
import { getOneHookRun } from './getOneHookRun';

/**
 * .what = clamps the pre-commit hook that halts a staged file with a raw timestamp
 * .why  = a timestamp in a tracked file leaks and churns; the hook is the one gate that
 *         catches it before commit, so its verdicts and its refusal render are pinned here
 * .note = the hook lives in .husky/, which jest does not scan, so its test lives here
 * .note = the hook is owned by the husky practice and pinned by check.timestamps.lock.sh,
 *         so these assertions track the practice's render (stderr only), never a local edit
 */
describe('check.timestamps.sh', () => {
  const hookPath = path.join(__dirname, '../../.husky/check.timestamps.sh');

  /**
   * .what = stage one file in a fresh repo, then run the hook there
   */
  const runHookOnStaged = (input: {
    slug: string;
    relPath: string;
    content: string;
    blobDamaged?: boolean;
  }): { stdout: string; stderr: string; exitCode: number } => {
    const { cwd } = genStagedRepo({
      slug: input.slug,
      files: { [input.relPath]: input.content },
      blobDamagedOf: input.blobDamaged ? input.relPath : null,
    });
    return getOneHookRun({ hookPath, cwd });
  };

  given('[case1] a staged snapshot that embeds a raw timestamp', () => {
    when('[t0] the hook runs', () => {
      const result = useBeforeAll(async () =>
        runHookOnStaged({
          slug: 'check-timestamps-stamp',
          relPath: '__snapshots__/reef.test.ts.snap',
          // date and clock are each built from parts, since the hook halts on a bare colon clock as well as on a full stamp
          content: `wave report observed at ${['2026-08-08', [14, 30, '00Z'].join(':')].join('T')}\n`,
        }),
      );

      then('it halts as a constraint, exit 2', () => {
        expect(result.exitCode).toBe(2);
        expect(result.stderr).toContain(
          '✋ ConstraintError: timestamps are forbidden in tracked files',
        );
      });

      then('it names the file and line', () => {
        // the newline after the line number anchors line 1, so line 10 or 11 never reads as a match
        expect(result.stderr).toContain(
          'file: __snapshots__/reef.test.ts.snap:1\n',
        );
        // the hook names the line number only and never echoes the stamp, so no mask is owed
        expect(result.stderr).toMatchSnapshot();
      });
    });
  });

  given('[case2] a staged snapshot that holds only an iso duration', () => {
    when('[t0] the hook runs', () => {
      const result = useBeforeAll(async () =>
        runHookOnStaged({
          slug: 'check-timestamps-duration',
          relPath: '__snapshots__/reef.test.ts.snap',
          content: 'paddle out window: PT12:30:00\n',
        }),
      );

      then('it passes: a duration is a fixed span, not an instant', () => {
        expect(result.exitCode).toBe(0);
        expect(result.stdout).toEqual('');
      });
    });
  });

  given('[case3] a staged file with no time at all', () => {
    when('[t0] the hook runs', () => {
      const result = useBeforeAll(async () =>
        runHookOnStaged({
          slug: 'check-timestamps-clean',
          relPath: 'notes/reef.md',
          content: 'the reef is calm today\n',
        }),
      );

      then('it passes silently', () => {
        expect(result.exitCode).toBe(0);
        expect(result.stdout).toEqual('');
      });
    });
  });

  /**
   * .what = one representative line per form of the hook's pattern, and the lines it must pass
   * .why  = the pattern joins many forms; a regression that dropped one would pass a suite
   *         with a single positive input, so each form is pinned by its own case
   * .note = each clock is built from parts at runtime, so this file never carries a stamp
   *         that the hook would halt on at commit
   */
  const asClock = (input: { parts: string[]; join: string }) =>
    input.parts.join(input.join);
  const FORM_CASES: { description: string; line: string; halts: boolean }[] = [
    {
      description: 'a bare colon clock',
      line: `the swell peaked at ${asClock({ parts: ['14', '30'], join: ':' })} today`,
      halts: true,
    },
    {
      description: 'a one-digit hour with a meridiem',
      line: `the tide turns at ${asClock({ parts: ['2', '30'], join: ':' })} pm`,
      halts: true,
    },
    {
      description: 'a T-joined colon clock',
      line: `observed T${asClock({ parts: ['14', '30', '00Z'], join: ':' })}`,
      halts: true,
    },
    {
      description: 'a T-joined dash clock, as a filename-safe stamp',
      line: `run.T${asClock({ parts: ['14', '30', '00Z'], join: '-' })}.log`,
      halts: true,
    },
    {
      description: 'an h-marked clock',
      line: `the set began at ${asClock({ parts: ['14', '30'], join: 'h' })}`,
      halts: true,
    },
    {
      description: 'a masked colon clock, which still leaks the rest',
      line: `the swell peaked at ${asClock({ parts: ['1#', '30'], join: ':' })} today`,
      halts: true,
    },
    {
      description: 'a zoned colon clock',
      line: `the set ended ${asClock({ parts: ['14', '30'], join: ':' })}Z`,
      halts: true,
    },
    {
      description: 'a zoned compact clock',
      line: `the set ended ${['1430', 'UTC'].join(' ')}`,
      halts: true,
    },
    {
      description: 'a basic date joined to a time by T',
      line: `run ${['2026', '0102'].join('')}T${['14', '3000Z'].join('')}`,
      halts: true,
    },
    {
      description: 'an iso date followed by a clock',
      line: `run ${['2026-01-02', asClock({ parts: ['14', '30'], join: ':' })].join(' ')}`,
      halts: true,
    },
    {
      description: 'an end-of-day clock',
      line: `due ${['2026-01-02', asClock({ parts: ['24', '00', '00'], join: ':' })].join('T')}`,
      halts: true,
    },
    {
      description: 'a dash-joined id with milliseconds',
      line: `run ${asClock({ parts: ['14', '30', '00', '123'], join: '-' })}Z`,
      halts: true,
    },
    {
      description: 'a compact zoned clock after a dot',
      line: `run.${['143000', 'Z'].join('')}.log`,
      halts: true,
    },
    {
      description: 'a path with a line and a column',
      line: 'see src/reef.ts:12:34 for the wave',
      halts: false,
    },
    {
      description: 'a port pair',
      line: 'forward 5432:5432 to the reef db',
      halts: false,
    },
    {
      description: 'an iso duration',
      line: 'paddle out window: PT12:30:00',
      halts: false,
    },
  ];
  FORM_CASES.forEach((thisCase, index) =>
    given(`[case5.${index}] a staged line with ${thisCase.description}`, () => {
      when('[t0] the hook runs', () => {
        const result = useBeforeAll(async () =>
          runHookOnStaged({
            slug: `check-timestamps-form-${index}`,
            relPath: 'notes/reef.md',
            content: `${thisCase.line}\n`,
          }),
        );

        then(thisCase.halts ? 'it halts, exit 2' : 'it passes, exit 0', () => {
          expect(result.exitCode).toBe(thisCase.halts ? 2 : 0);
        });
      });
    }),
  );

  given('[case4] a staged file whose blob git cannot read', () => {
    when('[t0] the hook runs', () => {
      const result = useBeforeAll(async () =>
        runHookOnStaged({
          slug: 'check-timestamps-damaged',
          relPath: 'notes/reef.md',
          content: 'the reef is calm today\n',
          blobDamaged: true,
        }),
      );

      then('it halts as a malfunction that names the file, exit 1', () => {
        expect(result.exitCode).toBe(1);
        expect(result.stderr).toContain(
          '💥 MalfunctionError: check.timestamps could not read the staged blob',
        );
        expect(result.stderr).toContain('notes/reef.md');
        expect(result.stderr.replace(/^fatal:.*\n/m, '')).toMatchSnapshot();
      });
    });
  });
});
