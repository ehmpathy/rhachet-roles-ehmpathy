import { spawnSync } from 'child_process';
import { ConstraintError } from 'helpful-errors';
import * as path from 'path';
import { given, then, useThen, when } from 'test-fns';

/**
 * .what = the release status reads against the real gh and the real github api:
 *         `get_pr_status` on a merged pr, `get_tag_runs` on a released tag
 * .why  = every other release suite fakes gh; this suite proves the contract the
 *         fakes mirror is true on the real service — the value arrives on stdout
 *         alone, whatever gh prints to stderr, and it passes the read guards
 * .note = read-only, on a merged pr and a released tag of this public repo; the
 *         token is the ehmpath test key (keyrack env test)
 * .note = ci never runs this suite: its secrets carry no ehmpath github token
 *         (jest.integration.config.ts excludes it, as it does the other real-api
 *         suites). run it by hand after a keyrack unlock; an absent token fails
 *         loud, never skips:
 *         npx jest -c jest.integration.config.ts --testMatch '<rootDir>/src/domain.roles/mechanic/skills/git.release/git.release.real.integration.test.ts'
 */
const SKILL_DIR = __dirname;
const REPO = 'ehmpathy/rhachet-roles-ehmpathy';
const PR_MERGED = '1619';
const TAG_RELEASED = 'v1.46.0';

// the repo root, five dirs above this suite, so the read works wherever jest runs
const REPO_ROOT = path.join(__dirname, '..', '..', '..', '..', '..');

/**
 * .what = the ehmpath test token: from the env, else from the unlocked keyrack
 * .why  = an unlock grants the key to the keyrack daemon, not to the jest env
 */
const getToken = (): string => {
  const fromEnv = process.env.EHMPATHY_SEATURTLE_GITHUB_TOKEN;
  if (fromEnv) return fromEnv;
  const answer = spawnSync(
    path.join(REPO_ROOT, 'node_modules', '.bin', 'rhachet'),
    [
      'keyrack',
      'get',
      '--key',
      'EHMPATHY_SEATURTLE_GITHUB_TOKEN',
      '--owner',
      'ehmpath',
      '--env',
      'test',
      '--json',
    ],
    { encoding: 'utf-8', cwd: REPO_ROOT },
  );
  const fromKeyrack: unknown = (() => {
    try {
      return JSON.parse(answer.stdout ?? '')?.grant?.key?.secret;
    } catch (error) {
      // only a reply that is not json reads as no grant; its stdout rides the error below
      if (!(error instanceof SyntaxError)) throw error;
      return null;
    }
  })();
  if (typeof fromKeyrack === 'string' && fromKeyrack) return fromKeyrack;
  throw new ConstraintError(
    'EHMPATHY_SEATURTLE_GITHUB_TOKEN is required for the real release read',
    {
      hint: 'unlock it: rhx keyrack unlock --owner ehmpath --env test --key EHMPATHY_SEATURTLE_GITHUB_TOKEN',
      keyrackExit: answer.status,
      keyrackStderr: (answer.stderr ?? '').trim().slice(-200),
    },
  );
};

/**
 * .what = call one release read operation with the real gh on PATH
 */
const runRead = (input: {
  functionName:
    | 'get_pr_status'
    | 'get_tag_runs'
    | 'parse_check_counts'
    | 'get_failed_checks'
    | 'get_tag_run_verdict';
  arg: string;
  token: string;
}): { stdout: string; stderr: string; status: number } => {
  const result = spawnSync(
    'bash',
    [
      '-c',
      'set -euo pipefail; source "$1/output.sh"; source "$1/git.release.operations.sh"; "$2" "$3"',
      '_',
      SKILL_DIR,
      input.functionName,
      input.arg,
    ],
    {
      encoding: 'utf-8',
      env: {
        ...process.env,
        SKILL_DIR,
        GH_TOKEN: input.token,
        GH_REPO: REPO,
      },
    },
  );
  return {
    stdout: result.stdout ?? '',
    stderr: result.stderr ?? '',
    status: result.status ?? 1,
  };
};

describe('git.release (real gh)', () => {
  given(`[case1] merged pr #${PR_MERGED} of this repo`, () => {
    when('[t0] get_pr_status reads it', () => {
      const result = useThen('the read runs', async () =>
        runRead({
          functionName: 'get_pr_status',
          arg: PR_MERGED,
          token: getToken(),
        }),
      );

      then('it exits 0', () => {
        expect(result.status).toBe(0);
      });

      then('its value is one pr status json, on stdout alone', () => {
        const status = JSON.parse(result.stdout);
        expect(Array.isArray(status.statusCheckRollup)).toBe(true);
        // a merged pr never leaves MERGED; its title is editable, so only its shape is pinned
        expect(status.state).toBe('MERGED');
        expect(typeof status.title).toBe('string');
      });

      // .why = the live shape is pinned by explicit assertions, never a snapshot: a
      //        snapshot of a keyed read cannot be written on a host without the key,
      //        and the shape below is exactly what get_pr_status asks gh for and
      //        what the verdict reads, so it is the contract the fakes must mirror
      then('its live shape matches the shape the fakes mirror', () => {
        const status = JSON.parse(result.stdout);
        expect(Object.keys(status).sort()).toEqual([
          'autoMergeRequest',
          'mergeStateStatus',
          'state',
          'statusCheckRollup',
          'title',
        ]);
        expect(status.statusCheckRollup.length).toBeGreaterThan(0);
        status.statusCheckRollup.forEach((entry: Record<string, unknown>) => {
          expect(['CheckRun', 'StatusContext']).toContain(entry.__typename);
          const fieldsRead =
            entry.__typename === 'CheckRun'
              ? { name: entry.name, status: entry.status }
              : { name: entry.context, status: entry.state };
          expect(typeof fieldsRead.name).toBe('string');
          expect(typeof fieldsRead.status).toBe('string');
        });
        // no gh hint ever enters the value
        expect(result.stdout).not.toMatch(/^hint:/m);
      });

      // the closed green set, on real conclusions: a merged pr went green, so
      // no real conclusion it carries may read as red or as still in progress
      then('its real checks count as none failed, none in progress', () => {
        const counts = runRead({
          functionName: 'parse_check_counts',
          arg: result.stdout,
          token: '',
        });
        expect(counts.status).toBe(0);
        expect(counts.stdout.trim()).toMatch(
          /^passed:[1-9]\d* failed:0 progress:0$/,
        );
      });

      then('its real red list is empty', () => {
        const failed = runRead({
          functionName: 'get_failed_checks',
          arg: result.stdout,
          token: '',
        });
        expect(failed.status).toBe(0);
        expect(JSON.parse(failed.stdout)).toEqual([]);
      });
    });
  });

  given(`[case2] released tag ${TAG_RELEASED} of this repo`, () => {
    when('[t0] get_tag_runs reads it', () => {
      const result = useThen('the read runs', async () =>
        runRead({
          functionName: 'get_tag_runs',
          arg: TAG_RELEASED,
          token: getToken(),
        }),
      );

      then('it exits 0', () => {
        expect(result.status).toBe(0);
      });

      then('its value is one json array of runs, on stdout alone', () => {
        const runs = JSON.parse(result.stdout);
        expect(Array.isArray(runs)).toBe(true);
        expect(runs.length).toBeGreaterThan(0);
        runs.forEach((run: { name: unknown; status: unknown }) => {
          expect(typeof run.name).toBe('string');
          expect(typeof run.status).toBe('string');
        });
      });

      // .why = as case1: each run carries exactly the fields get_tag_runs asks for
      then('its live shape matches the shape the fakes mirror', () => {
        const runs = JSON.parse(result.stdout);
        runs.forEach((run: Record<string, unknown>) => {
          expect(Object.keys(run).sort()).toEqual([
            'conclusion',
            'name',
            'startedAt',
            'status',
            'updatedAt',
            'url',
          ]);
        });
        // no gh hint ever enters the value
        expect(result.stdout).not.toMatch(/^hint:/m);
      });

      // a released tag's runs are real conclusions; the tag verdict reads them green
      then('its real runs read as passed', () => {
        const verdict = runRead({
          functionName: 'get_tag_run_verdict',
          arg: result.stdout,
          token: '',
        });
        expect(verdict.status).toBe(0);
        expect(verdict.stdout.trim()).toEqual('passed');
      });
    });
  });
});
