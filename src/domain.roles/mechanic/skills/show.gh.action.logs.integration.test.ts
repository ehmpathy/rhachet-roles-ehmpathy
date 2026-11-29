import { spawnSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import { genTempDir, given, then, useThen, when } from 'test-fns';

import { configureTestGitUser } from '@src/.test/configureTestGitUser';
import { getLiveGithubToken } from '@src/.test/getLiveGithubToken';
import { isLiveTargeted } from '@src/.test/isLiveTargeted';

/**
 * .what = integration tests for show.gh.action.logs.sh
 * .why = verify log fetch handles github api delays and error responses
 * .mock = gh, a stub first on PATH, in case1-7
 * .why  = the stub drives the delays, refusals, and http errors the real api gives on no schedule
 * .real = case8 runs the same reads on the real github (TEST_LIVE=github, ehmpath test token)
 */
describe('show.gh.action.logs.sh', () => {
  const scriptPath = path.join(__dirname, 'show.gh.action.logs.sh');

  /**
   * .what = helper to set up a temp git repo with mocked gh cli
   * .why = reduces boilerplate and enables gh api response simulation
   */
  const setupTempRepo = (args: { branch?: string; ghMock: string }): string => {
    const tempDir = genTempDir({
      slug: 'show-gh-action-logs-test',
      git: true,
    });

    // configure git user
    configureTestGitUser({ cwd: tempDir });

    // create branch if specified
    if (args.branch) {
      spawnSync('git', ['checkout', '-b', args.branch], { cwd: tempDir });
    }

    // create fake bin dir with gh mock
    // .mock = gh, per case; see the file header for .why and .real (case8, the real github)
    const fakeBinDir = path.join(tempDir, '.fakebin');
    fs.mkdirSync(fakeBinDir, { recursive: true });
    fs.writeFileSync(path.join(fakeBinDir, 'gh'), args.ghMock);
    fs.chmodSync(path.join(fakeBinDir, 'gh'), '755');

    return tempDir;
  };

  /**
   * .what = run show.gh.action.logs in the given temp dir with mocked gh
   * .why = consistent invocation across test cases
   */
  const runScript = (args: {
    tempDir: string;
    scriptArgs: string[];
  }): { stdout: string; stderr: string; exitCode: number } => {
    const fakeBinDir = path.join(args.tempDir, '.fakebin');

    // note: BufferEncoding is a TypeScript type name, not a gerund
    const result = spawnSync('bash', [scriptPath, ...args.scriptArgs], {
      cwd: args.tempDir,
      encoding: 'utf-8' as BufferEncoding,
      stdio: ['pipe', 'pipe', 'pipe'],
      env: {
        ...process.env,
        PATH: `${fakeBinDir}:${process.env.PATH}`,
        GH_PAGER: '',
        RETRY_DELAY: '0', // skip sleep in tests
        RETRY_LIMIT: '5', // cap retries in tests
      },
    });

    return {
      stdout: result.stdout ?? '',
      stderr: result.stderr ?? '',
      exitCode: result.status ?? 1,
    };
  };

  /**
   * .what = the render, with the temp dir and the run's created stamp masked
   * .why = the temp dir path differs per run; a clock stamp is forbidden in a tracked file
   */
  const asStableRender = (input: {
    result: { stdout: string; exitCode: number };
    tempDir: string;
  }): { exitCode: number; stdout: string } => ({
    exitCode: input.result.exitCode,
    stdout: input.result.stdout
      .split(input.tempDir)
      .join('<temp>')
      .replace(/created: \S+/g, 'created: <created>'),
  });

  given('[case1] logs are immediately available', () => {
    when('[t0] api returns logs on first attempt', () => {
      then('shows logs without retry message', () => {
        const tempDir = setupTempRepo({
          branch: 'feature/test',
          ghMock: `#!/bin/bash
case "$*" in
  "auth status")
    exit 0
    ;;
  "run list"*)
    echo '[{"databaseId":123,"workflowName":"test","status":"completed","conclusion":"failure","createdAt":"2024-01-01T00:00:00Z"}]'
    ;;
  "repo view"*)
    echo '{"nameWithOwner":"test/repo"}'
    ;;
  *"actions/runs/123/jobs"*)
    echo '[{"id":456,"name":"test-unit","conclusion":"failure"}]'
    ;;
  *"actions/jobs/456/logs"*)
    echo "FAIL src/test.ts"
    echo "  expected 1 to equal 2"
    echo "PASS other test"
    ;;
  *)
    echo "unhandled: $*" >&2
    exit 1
    ;;
esac
`,
        });

        const result = runScript({
          tempDir,
          scriptArgs: ['--flow', 'test'],
        });

        expect(result.stdout).toContain('FAIL src/test.ts');
        expect(result.stdout).toContain('expected 1 to equal 2');
        expect(result.stdout).not.toContain('logs not ready');
        expect(result.exitCode).toBe(0);
        expect(asStableRender({ result, tempDir })).toMatchSnapshot();
      });
    });
  });

  given('[case6] logs carry ansi color codes, as jest output does', () => {
    when('[t0] gh refuses a body with escapes unless allowed', () => {
      then('shows the failure text, with the codes stripped', () => {
        const tempDir = setupTempRepo({
          branch: 'feature/test',
          ghMock: `#!/bin/bash
case "$*" in
  "auth status")
    exit 0
    ;;
  "run list"*)
    echo '[{"databaseId":123,"workflowName":"test","status":"completed","conclusion":"failure","createdAt":"2024-01-01T00:00:00Z"}]'
    ;;
  "repo view"*)
    echo '{"nameWithOwner":"test/repo"}'
    ;;
  *"actions/runs/123/jobs"*)
    echo '[{"id":456,"name":"test-unit","conclusion":"failure"}]'
    ;;
  *"actions/jobs/456/logs"*)
    if [[ "$*" != *"--allow-escape-sequences"* ]]; then
      echo "the response contains terminal escape sequences; pass --allow-escape-sequences to output it anyway" >&2
      exit 1
    fi
    printf '\\033[31mFAIL\\033[39m src/reef.test.ts\\n'
    printf '  expected \\033[32m1\\033[39m to equal \\033[31m2\\033[39m\\n'
    printf 'PASS other test\\n'
    ;;
  *)
    echo "unhandled: $*" >&2
    exit 1
    ;;
esac
`,
        });

        const result = runScript({
          tempDir,
          scriptArgs: ['--flow', 'test'],
        });

        expect(result.stdout).toContain('FAIL src/reef.test.ts');
        expect(result.stdout).toContain('expected 1 to equal 2');
        expect(result.stdout).not.toContain('terminal escape sequences');
        expect(result.stdout).not.toContain('\u001b[');
        expect(result.exitCode).toBe(0);
        expect(asStableRender({ result, tempDir })).toMatchSnapshot();
      });
    });
  });

  given('[case7] a ready log whose own text names an http error', () => {
    when(
      '[t0] gh answers 0 with a body that says HTTP 404 and not available',
      () => {
        then('shows the logs at once, never read as not ready', () => {
          const tempDir = setupTempRepo({
            branch: 'feature/test',
            ghMock: `#!/bin/bash
case "$*" in
  "auth status")
    exit 0
    ;;
  "run list"*)
    echo '[{"databaseId":123,"workflowName":"test","status":"completed","conclusion":"failure","createdAt":"2024-01-01T00:00:00Z"}]'
    ;;
  "repo view"*)
    echo '{"nameWithOwner":"test/repo"}'
    ;;
  *"actions/runs/123/jobs"*)
    echo '[{"id":456,"name":"test-unit","conclusion":"failure"}]'
    ;;
  *"actions/jobs/456/logs"*)
    echo "FAIL src/reef.test.ts"
    echo "  ✕ then: a gone pr reads as HTTP 404, and the watch says the pr is not available"
    echo "PASS other test"
    ;;
  *)
    echo "unhandled: $*" >&2
    exit 1
    ;;
esac
`,
          });

          const result = runScript({
            tempDir,
            scriptArgs: ['--flow', 'test'],
          });

          expect(result.stdout).toContain('FAIL src/reef.test.ts');
          expect(result.stdout).toContain('reads as HTTP 404');
          expect(result.stdout).not.toContain('logs not ready');
          expect(result.exitCode).toBe(0);
          expect(asStableRender({ result, tempDir })).toMatchSnapshot();
        });
      },
    );
  });

  given('[case2] logs are delayed (github slow)', () => {
    when('[t0] api returns error then succeeds', () => {
      then('retries and eventually shows logs', () => {
        // create state file to track call count
        const tempDir = setupTempRepo({
          branch: 'feature/test',
          ghMock: `#!/bin/bash
STATE_FILE="$PWD/.gh-call-count"

case "$*" in
  "auth status")
    exit 0
    ;;
  "run list"*)
    echo '[{"databaseId":123,"workflowName":"test","status":"completed","conclusion":"failure","createdAt":"2024-01-01T00:00:00Z"}]'
    ;;
  "repo view"*)
    echo '{"nameWithOwner":"test/repo"}'
    ;;
  *"actions/runs/123/jobs"*)
    echo '[{"id":456,"name":"test-unit","conclusion":"failure"}]'
    ;;
  *"actions/jobs/456/logs"*)
    # track call count
    if [ -f "$STATE_FILE" ]; then
      COUNT=$(cat "$STATE_FILE")
    else
      COUNT=0
    fi
    COUNT=$((COUNT + 1))
    echo "$COUNT" > "$STATE_FILE"

    # fail first 2 attempts, succeed on 3rd
    if [ "$COUNT" -lt 3 ]; then
      echo "HTTP 404: job is still active" >&2
      exit 1
    fi
    echo "FAIL src/delayed.ts"
    echo "  assertion failed"
    echo "PASS done"
    ;;
  *)
    echo "unhandled: $*" >&2
    exit 1
    ;;
esac
`,
        });

        const result = runScript({
          tempDir,
          scriptArgs: ['--flow', 'test'],
        });

        expect(result.stdout).toContain('logs not ready');
        expect(result.stdout).toContain('FAIL src/delayed.ts');
        expect(result.exitCode).toBe(0);
        expect(asStableRender({ result, tempDir })).toMatchSnapshot();
      });
    });
  });

  given('[case3] logs never become available', () => {
    when('[t0] api keeps return error', () => {
      then('shows malfunction error after max retries', () => {
        const tempDir = setupTempRepo({
          branch: 'feature/test',
          ghMock: `#!/bin/bash
case "$*" in
  "auth status")
    exit 0
    ;;
  "run list"*)
    echo '[{"databaseId":123,"workflowName":"test","status":"completed","conclusion":"failure","createdAt":"2024-01-01T00:00:00Z"}]'
    ;;
  "repo view"*)
    echo '{"nameWithOwner":"test/repo"}'
    ;;
  *"actions/runs/123/jobs"*)
    echo '[{"id":456,"name":"test-unit","conclusion":"failure"}]'
    ;;
  *"actions/jobs/456/logs"*)
    # always return error
    echo "HTTP 404: job is still active"
    exit 1
    ;;
  *)
    echo "unhandled: $*" >&2
    exit 1
    ;;
esac
`,
        });

        const result = runScript({
          tempDir,
          scriptArgs: ['--flow', 'test'],
        });

        expect(result.stdout).toContain('logs not ready');
        expect(result.stdout).toContain('💥 logs unavailable after');
        expect(result.stdout).toContain('gh run view 123 --log-failed');
        expect(result.exitCode).toBe(0); // continues to next job, does not fail
        expect(asStableRender({ result, tempDir })).toMatchSnapshot();
      });
    });
  });

  given('[case4] constraint errors', () => {
    when('[t0] --flow not provided', () => {
      then('shows constraint error with stophand', () => {
        const tempDir = setupTempRepo({
          branch: 'feature/test',
          ghMock: `#!/bin/bash
exit 0
`,
        });

        const result = runScript({
          tempDir,
          scriptArgs: [],
        });

        expect(result.stdout).toContain('✋ error: --flow is required');
        expect(result.exitCode).toBe(2);
        expect(asStableRender({ result, tempDir })).toMatchSnapshot();
      });
    });

    when('[t1] no runs found for branch', () => {
      then('shows constraint error', () => {
        const tempDir = setupTempRepo({
          branch: 'feature/empty',
          ghMock: `#!/bin/bash
case "$*" in
  "auth status")
    exit 0
    ;;
  "run list"*)
    echo '[]'
    ;;
  *)
    exit 0
    ;;
esac
`,
        });

        const result = runScript({
          tempDir,
          scriptArgs: ['--flow', 'test'],
        });

        expect(result.stdout).toContain('✋ no runs found');
        expect(result.exitCode).toBe(2);
        expect(asStableRender({ result, tempDir })).toMatchSnapshot();
      });
    });
  });

  given('[case5] not authenticated', () => {
    when('[t0] gh auth status fails', () => {
      then('shows constraint error', () => {
        const tempDir = setupTempRepo({
          branch: 'feature/test',
          ghMock: `#!/bin/bash
case "$*" in
  "auth status")
    exit 1
    ;;
  *)
    exit 0
    ;;
esac
`,
        });

        const result = runScript({
          tempDir,
          scriptArgs: ['--flow', 'test'],
        });

        expect(result.stdout).toContain('✋ error: not authenticated');
        expect(result.exitCode).toBe(2);
        expect(asStableRender({ result, tempDir })).toMatchSnapshot();
      });
    });
  });

  given.runIf(isLiveTargeted({ mechanism: 'github' }))(
    '[case8] the real github answers each read the stub mirrors (TEST_LIVE=github)',
    () => {
      when('[t0] full logs of the lint job, latest test run on main', () => {
        const result = useThen(
          'the skill reads the real run, jobs, and logs',
          () => {
            // a repo on main whose origin is this public repo; the reads are github's alone
            const tempDir = genTempDir({
              slug: 'show-gh-action-logs-live',
              git: true,
            });
            configureTestGitUser({ cwd: tempDir });
            spawnSync(
              'git',
              [
                'remote',
                'add',
                'origin',
                'https://github.com/ehmpathy/rhachet-roles-ehmpathy.git',
              ],
              { cwd: tempDir },
            );

            // the real gh, with the ehmpath test token alone: no host login decides the read
            const ghConfigDir = genTempDir({
              slug: 'show-gh-action-logs-live-gh',
            });
            const env: NodeJS.ProcessEnv = {
              ...process.env,
              GH_TOKEN: getLiveGithubToken(),
              GH_CONFIG_DIR: ghConfigDir,
              GH_PAGER: '',
              RETRY_DELAY: '5',
              RETRY_LIMIT: '3',
            };
            delete env.GITHUB_TOKEN;
            const spawned = spawnSync(
              'bash',
              [
                scriptPath,
                '--flow',
                'test',
                '--branch',
                'main',
                '--scope',
                'lint',
                '--full',
              ],
              { cwd: tempDir, env, encoding: 'utf-8' as BufferEncoding },
            );
            return {
              stdout: spawned.stdout ?? '',
              stderr: spawned.stderr ?? '',
              exitCode: spawned.status ?? 1,
            };
          },
        );

        then(
          'the run list and the jobs read parse: a run id and a lint job',
          () => {
            expect(result.stdout).toMatch(/🐚 run\n {3}├─ id: \d+\n/);
            expect(result.stdout).toMatch(/┃ ⛈️ {2}.*lint/i);
          },
        );

        then(
          'the job log read answers a body: ready, never the retry floor',
          () => {
            expect(result.exitCode).toBe(0);
            expect(result.stdout).not.toContain('logs unavailable');
            expect(result.stdout).not.toContain('\u001b[');
          },
        );
      });
    },
  );
});
