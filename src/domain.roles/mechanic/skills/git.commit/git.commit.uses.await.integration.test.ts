import { spawn, spawnSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import { genTempDir, given, then, useThen, when } from 'test-fns';

/**
 * .what = integration tests for git.commit.uses.await.sh
 * .why  = prove the await returns once the global switch reads open, polls while it
 *         reads shut, and gives up loud at the deadline. each case writes a real
 *         global meter file under a temp HOME, so the await reads it through the
 *         commit gate's own reader (check_global_blocker), never a fake
 */
describe('git.commit.uses.await.sh', () => {
  const scriptPath = path.join(__dirname, 'git.commit.uses.await.sh');

  /**
   * .what = a temp HOME with the global commit meter in the given condition
   * .why  = the global switch is a human-only toggle on the real machine; a temp
   *         HOME lets a case set it with no touch of the human's own meter
   */
  const genHome = (input: { meter: 'absent' | 'blocked' | 'damaged' }) => {
    const homeDir = genTempDir({ slug: 'git-commit-uses-await-home' });
    const meterPath = path.join(
      homeDir,
      '.rhachet/storage/repo=ehmpathy/role=mechanic/.meter/git.commit.uses.jsonc',
    );
    fs.mkdirSync(path.dirname(meterPath), { recursive: true });
    if (input.meter === 'blocked')
      fs.writeFileSync(meterPath, '{ "blocked": true }\n');
    if (input.meter === 'damaged')
      fs.writeFileSync(meterPath, '{ "blocked": "not really" }\n');
    return { homeDir, meterPath };
  };

  // drop BASH_ENV: a host rc file it names can redefine commands the skill calls
  const asEnvHermetic = (input: { homeDir: string }) => ({
    ...Object.fromEntries(
      Object.entries(process.env).filter(([key]) => key !== 'BASH_ENV'),
    ),
    HOME: input.homeDir,
  });

  const run = (input: {
    meter: 'absent' | 'blocked' | 'damaged';
    args: string[];
  }): { stdout: string; stderr: string; exitCode: number } => {
    const { homeDir } = genHome({ meter: input.meter });
    const result = spawnSync('bash', [scriptPath, ...input.args], {
      encoding: 'utf-8',
      stdio: ['pipe', 'pipe', 'pipe'],
      env: asEnvHermetic({ homeDir }),
    });
    return {
      stdout: result.stdout ?? '',
      stderr: result.stderr ?? '',
      exitCode: result.status ?? 1,
    };
  };

  /**
   * .what = replace each clock time in stdout with a stable placeholder
   * .why  = the await prints the live clock, and a committed snapshot may carry
   *         no clock time; the mask keeps every other byte under the snapshot
   */
  const asStdoutClockMasked = (input: { stdout: string }): string =>
    input.stdout
      .replace(/\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ/g, '<iso-time>')
      .replace(/\d\d:\d\d:\d\dZ/g, '<clock>');

  /**
   * .what = the clock mask, plus the nap length masked and back-to-back shut reads
   *         shown once
   * .why  = a timed poll prints one shut read per nap, and how many land before a
   *         lift or a deadline turns on a second boundary; the shape of each read,
   *         and the line that ends the poll, stay under the snapshot
   */
  const asStdoutPollMasked = (input: { stdout: string }): string =>
    asStdoutClockMasked(input)
      .replace(/next read in \d+s/g, 'next read in <n>s')
      .split('\n')
      .filter((line, index, lines) => line !== lines[index - 1])
      .join('\n');

  const untilFar = '2099-01-01T00:00:00Z';
  const untilPast = '2000-01-01T00:00:00Z';

  given('[case1] the switch reads open (no global blocker)', () => {
    when('[t0] the await runs', () => {
      const result = useThen('it runs', async () =>
        run({ meter: 'absent', args: ['--until', untilFar] }),
      );

      then('exit 0 after one read, with no shut report', () => {
        expect(result.exitCode).toBe(0);
        expect(result.stdout).toContain('switch open at');
        expect(result.stdout).not.toContain('💤 shut');
        expect(asStdoutClockMasked(result)).toMatchSnapshot();
      });
    });
  });

  given('[case2] the switch reads shut, then a human lifts it', () => {
    when('[t0] the await polls once a second', () => {
      const result = useThen('it runs', async () => {
        const { homeDir, meterPath } = genHome({ meter: 'blocked' });
        const child = spawn(
          'bash',
          [scriptPath, '--until', untilFar, '--every', '1'],
          { env: asEnvHermetic({ homeDir }) },
        );
        const chunks = { stdout: '', stderr: '' };
        child.stdout.on('data', (data) => {
          chunks.stdout += String(data);
        });
        child.stderr.on('data', (data) => {
          chunks.stderr += String(data);
        });
        // lift the blocker after the first shut read, as `allow --global` would
        const lift = setTimeout(() => fs.rmSync(meterPath), 1500);
        const exitCode = await new Promise<number>((done) =>
          child.on('close', (code) => done(code ?? 1)),
        );
        clearTimeout(lift);
        return { ...chunks, exitCode };
      });

      then('exit 0 once lifted; each shut read names the reason', () => {
        expect(result.exitCode).toBe(0);
        expect(result.stdout).toMatch(
          /💤 shut \(commits blocked globally\) at/,
        );
        expect(result.stdout).toContain('switch open at');
        expect(asStdoutPollMasked(result)).toMatchSnapshot();
      });
    });
  });

  given('[case3] the switch reads shut past the deadline', () => {
    when('[t0] the await runs', () => {
      const result = useThen('it runs', async () =>
        run({ meter: 'blocked', args: ['--until', untilPast] }),
      );

      then(
        'exit 2; the refusal, the reason, and the meter path show on both streams',
        () => {
          expect(result.exitCode).toBe(2);
          expect(result.stdout).toContain(
            `global commit switch still shut at the deadline ${untilPast}`,
          );
          expect(result.stdout).toContain(
            'why: commits blocked globally (~/.rhachet/storage/repo=ehmpathy/role=mechanic/.meter/git.commit.uses.jsonc)',
          );
          expect(result.stderr).toContain('still shut at the deadline');
          expect(asStdoutClockMasked(result)).toMatchSnapshot();
        },
      );
    });
  });

  given('[case4] the contract surface', () => {
    when('[t0] --until is absent', () => {
      const result = useThen('it runs', async () =>
        run({ meter: 'absent', args: [] }),
      );

      then('exit 2; the refusal names the fix on both streams', () => {
        expect(result.exitCode).toBe(2);
        expect(result.stdout).toContain('--until <iso utc time> is required');
        expect(result.stdout).toContain(
          'fix: rhx git.commit.uses.await --until',
        );
        expect(result.stderr).toContain('--until <iso utc time> is required');
        expect(result.stdout).not.toContain('switch open');
        expect(asStdoutClockMasked(result)).toMatchSnapshot();
      });
    });

    when('[t1] --help is asked for', () => {
      const result = useThen('it runs', async () =>
        run({ meter: 'absent', args: ['--help'] }),
      );

      then('exit 0; the header says what it does and how to call it', () => {
        expect(result.exitCode).toBe(0);
        expect(result.stdout).toContain(
          '.what = wait until the global commit switch reads open',
        );
        expect(result.stdout).toContain(
          '--until 2026-11-18T02:30:00Z --every 120',
        );
        expect(result.stdout).not.toContain('set -euo pipefail');
        expect(asStdoutClockMasked(result)).toMatchSnapshot();
      });
    });

    when('[t2] an unknown arg is passed', () => {
      const result = useThen('it runs', async () =>
        run({ meter: 'absent', args: ['--until', untilFar, '--wave'] }),
      );

      then('exit 2; the refusal names the arg on both streams', () => {
        expect(result.exitCode).toBe(2);
        expect(result.stdout).toContain('unknown arg --wave');
        expect(result.stderr).toContain('unknown arg --wave');
        expect(result.stdout).not.toContain('switch open');
        expect(asStdoutClockMasked(result)).toMatchSnapshot();
      });
    });

    when('[t3] --until does not parse as a time', () => {
      const result = useThen('it runs', async () =>
        run({ meter: 'absent', args: ['--until', 'low-tide'] }),
      );

      then('exit 2; a ConstraintError names the format on both streams', () => {
        expect(result.exitCode).toBe(2);
        expect(result.stdout).toContain(
          "✋ ConstraintError: --until must be an iso utc time, got 'low-tide'",
        );
        expect(result.stderr).toContain('--until must be an iso utc time');
        expect(asStdoutClockMasked(result)).toMatchSnapshot();
      });
    });
  });

  given('[case5] --every is not a whole count of seconds', () => {
    when('[t0] the await runs with --every soon', () => {
      const result = useThen('it runs', async () =>
        run({
          meter: 'absent',
          args: ['--until', untilFar, '--every', 'soon'],
        }),
      );

      then('exit 2; a ConstraintError names the format on both streams', () => {
        expect(result.exitCode).toBe(2);
        expect(result.stdout).toContain(
          "✋ ConstraintError: --every must be a whole count of seconds, 1 or more, got 'soon'",
        );
        expect(result.stderr).toContain('--every must be a whole count');
        expect(asStdoutClockMasked(result)).toMatchSnapshot();
      });
    });

    when('[t1] the await runs with --every 0', () => {
      const result = useThen('it runs', async () =>
        run({ meter: 'absent', args: ['--until', untilFar, '--every', '0'] }),
      );

      then(
        'exit 2; a zero interval is refused before any read, so no busy loop',
        () => {
          expect(result.exitCode).toBe(2);
          expect(result.stdout).toContain(
            "--every must be a whole count of seconds, 1 or more, got '0'",
          );
          expect(result.stderr).toContain('1 or more');
          expect(result.stdout).not.toContain('switch open');
          expect(asStdoutClockMasked(result)).toMatchSnapshot();
        },
      );
    });
  });

  given('[case6] the global meter file is damaged', () => {
    when('[t0] the await runs past the deadline', () => {
      const result = useThen('it runs', async () =>
        run({ meter: 'damaged', args: ['--until', untilPast] }),
      );

      then(
        'exit 2; a damaged file reads as shut, as the commit gate reads it, never as open',
        () => {
          expect(result.exitCode).toBe(2);
          expect(result.stdout).not.toContain('switch open');
          expect(result.stdout).toContain(
            'why: global blocker file corrupt (~/.rhachet/storage/repo=ehmpathy/role=mechanic/.meter/git.commit.uses.jsonc)',
          );
          expect(result.stderr).toContain('global blocker file corrupt');
          expect(asStdoutClockMasked(result)).toMatchSnapshot();
        },
      );
    });
  });

  given('[case7] --until in a form only gnu date reads', () => {
    when('[t0] the await runs with --until tomorrow', () => {
      const result = useThen('it runs', async () =>
        run({ meter: 'absent', args: ['--until', 'tomorrow'] }),
      );

      then('exit 2; the one iso utc form is required on every platform', () => {
        expect(result.exitCode).toBe(2);
        expect(result.stdout).toContain(
          "--until must be an iso utc time, got 'tomorrow'",
        );
        expect(result.stderr).toContain('--until must be an iso utc time');
        expect(asStdoutClockMasked(result)).toMatchSnapshot();
      });
    });
  });

  given('[case8] a deadline nearer than one interval', () => {
    when(
      '[t0] the await runs with --every 3600 and the deadline 2s away',
      () => {
        const result = useThen('it runs', async () => {
          const untilNear = `${new Date(Date.now() + 2000).toISOString().slice(0, 19)}Z`;
          return run({
            meter: 'blocked',
            args: ['--until', untilNear, '--every', '3600'],
          });
        });

        then(
          'exit 2 at the deadline; each nap is cut to the time left, never the full interval',
          () => {
            expect(result.exitCode).toBe(2);
            expect(result.stdout).toContain('still shut at the deadline');
            expect(result.stdout).not.toContain('next read in 3600s');
            expect(result.stdout).toMatch(/next read in [12]s/);
            expect(result.stderr).toContain('still shut at the deadline');
            expect(asStdoutPollMasked(result)).toMatchSnapshot();
          },
        );
      },
    );
  });
});
