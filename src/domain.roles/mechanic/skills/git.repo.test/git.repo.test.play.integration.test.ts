import { spawnSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import { genTempDir, given, then, useThen, when } from 'test-fns';

import { maskSpinnerTicks } from '@src/.test/maskSpinnerTicks';

/**
 * .what = journey tests for git.repo.test skill
 * .why  = verifies all test types, flags, and edge cases work correctly
 * .mock = PATH shims for `npm`/`pnpm` (canned stdout, stderr, exit), `rhx` (keyrack
 *         unlock pass or fail), and `jest --listTests` (a fixed file list), written
 *         into a `.fakebin` dir by setupFixture and by [case11] and [case22]
 * .why  = these journeys pin the skill's own render and exit for exact jest and
 *         keyrack outputs (a red suite of N tests, a locked key, a scope that matches
 *         K files); a real jest run cannot be made to print one exact frame on
 *         demand, and a real keyrack lock state cannot be summoned per case
 * .real = git.repo.test.integration.test.ts runs real npm over real package.json
 *         commands; git.repo.test.scope.integration.test.ts runs real jest through
 *         symlinked node_modules; git.repo.test.bound.integration.test.ts runs the
 *         real fuse; [case19] here runs real keyrack and real npm, on a dev box
 *         only (it skips in CI, which may hold no ehmpath keyrack)
 */
describe('git.repo.test', () => {
  const skillPath = path.join(__dirname, 'git.repo.test.sh');

  /**
   * .what = run git.repo.test skill in a temp directory
   */
  const runGitRepoTest = (args: {
    tempDir: string;
    gitRepoTestArgs: string[];
    env?: NodeJS.ProcessEnv;
  }): { stdout: string; stderr: string; exitCode: number } => {
    // add --mode apply by default if no mode specified (plan mode is now default)
    // insert before -- if present, otherwise append
    const hasMode = args.gitRepoTestArgs.includes('--mode');
    let effectiveArgs: string[];
    if (hasMode) {
      effectiveArgs = args.gitRepoTestArgs;
    } else {
      const dashDashIndex = args.gitRepoTestArgs.indexOf('--');
      if (dashDashIndex >= 0) {
        // insert before -- so --mode apply goes to skill, not jest
        effectiveArgs = [
          ...args.gitRepoTestArgs.slice(0, dashDashIndex),
          '--mode',
          'apply',
          ...args.gitRepoTestArgs.slice(dashDashIndex),
        ];
      } else {
        effectiveArgs = [...args.gitRepoTestArgs, '--mode', 'apply'];
      }
    }
    const result = spawnSync('bash', [skillPath, ...effectiveArgs], {
      cwd: args.tempDir,
      encoding: 'utf-8',
      stdio: ['pipe', 'pipe', 'pipe'],
      env: args.env ?? process.env,
      timeout: 60_000, // 60s timeout to prevent indefinite hangs
    });
    return {
      stdout: result.stdout ?? '',
      stderr: result.stderr ?? '',
      exitCode: result.status ?? 1,
    };
  };

  /**
   * .what = create a fixture repo with test infrastructure
   */
  const setupFixture = (config: {
    packageJson: object;
    jestConfig?: string;
    jestConfigs?: Array<'unit' | 'integration' | 'acceptance'>;
    testFiles?: Record<string, string>;
    mockKeyrack?: boolean;
    mockKeyrackFail?: boolean;
    mockNpm?: { exitCode: number; stdout?: string; stderr?: string };
    /** mock npx jest --listTests response (files to return, or 'fail' to simulate failure) */
    mockListTests?: string[] | 'fail';
  }): { tempDir: string; env: NodeJS.ProcessEnv } => {
    const tempDir = genTempDir({ slug: 'git-repo-test', git: true });

    // write package.json
    fs.writeFileSync(
      path.join(tempDir, 'package.json'),
      JSON.stringify(config.packageJson, null, 2),
    );

    // write jest.config.js if provided (legacy)
    if (config.jestConfig) {
      fs.writeFileSync(path.join(tempDir, 'jest.config.js'), config.jestConfig);
    }

    // write jest.{type}.config.ts files (required by skill validation)
    if (config.jestConfigs) {
      for (const configType of config.jestConfigs) {
        fs.writeFileSync(
          path.join(tempDir, `jest.${configType}.config.ts`),
          `module.exports = { testMatch: ['**/*.${configType}.test.ts'] };`,
        );
      }
    }

    // write test files if provided
    if (config.testFiles) {
      for (const [filePath, content] of Object.entries(config.testFiles)) {
        const fullPath = path.join(tempDir, filePath);
        fs.mkdirSync(path.dirname(fullPath), { recursive: true });
        fs.writeFileSync(fullPath, content);
      }
    }

    let env = { ...process.env };

    // lookup real rhx path BEFORE modifying PATH (to avoid mock finding itself)
    const realRhxPath = spawnSync('which', ['rhx'], {
      encoding: 'utf-8',
    }).stdout.trim();

    // mock keyrack for hermetic tests
    if (config.mockKeyrack) {
      const fakeBinDir = path.join(tempDir, '.fakebin');
      fs.mkdirSync(fakeBinDir, { recursive: true });
      fs.writeFileSync(
        path.join(fakeBinDir, 'rhx'),
        `#!/bin/bash
if [[ "$1" == "keyrack" && "$2" == "unlock" ]]; then
  echo "unlocked ehmpath/test"
  exit 0
fi
if [[ "$1" == "keyrack" && "$2" == "source" ]]; then
  # emit no-op env vars (skill expects eval-able output)
  echo "# mock keyrack source"
  exit 0
fi
# pass through to real rhx for other commands (use absolute path to avoid recursion)
exec "${realRhxPath}" "$@"
`,
      );
      fs.chmodSync(path.join(fakeBinDir, 'rhx'), '755');
      env = { ...env, PATH: `${fakeBinDir}:${process.env.PATH}` };
    }

    // mock keyrack to fail for error path tests
    if (config.mockKeyrackFail) {
      const fakeBinDir = path.join(tempDir, '.fakebin');
      fs.mkdirSync(fakeBinDir, { recursive: true });
      fs.writeFileSync(
        path.join(fakeBinDir, 'rhx'),
        `#!/bin/bash
if [[ "$1" == "keyrack" && "$2" == "unlock" ]]; then
  echo "keyrack unlock failed: vault locked" >&2
  exit 1
fi
if [[ "$1" == "keyrack" && "$2" == "source" ]]; then
  # emit no-op env vars (skill expects eval-able output)
  echo "# mock keyrack source"
  exit 0
fi
# pass through to real rhx for other commands (use absolute path to avoid recursion)
exec "${realRhxPath}" "$@"
`,
      );
      fs.chmodSync(path.join(fakeBinDir, 'rhx'), '755');
      env = { ...env, PATH: `${fakeBinDir}:${process.env.PATH}` };
    }

    // mock npm/pnpm for controlled test output
    // note: on systems where `npm` is a shell function that delegates to `pnpm`,
    // we must mock BOTH binaries to ensure the mock is used regardless of which
    // package manager the shell function dispatches to.
    if (config.mockNpm) {
      const fakeBinDir = path.join(tempDir, '.fakebin');
      fs.mkdirSync(fakeBinDir, { recursive: true });

      const npmStdout = config.mockNpm.stdout ?? '';
      const npmStderr = config.mockNpm.stderr ?? '';
      const npmExitCode = config.mockNpm.exitCode;

      const mockScript = `#!/bin/bash
echo "${npmStdout.replace(/"/g, '\\"')}"
echo "${npmStderr.replace(/"/g, '\\"')}" >&2
exit ${npmExitCode}
`;

      // mock both npm and pnpm binaries
      for (const bin of ['npm', 'pnpm']) {
        fs.writeFileSync(path.join(fakeBinDir, bin), mockScript);
        fs.chmodSync(path.join(fakeBinDir, bin), '755');
      }
      env = { ...env, PATH: `${fakeBinDir}:${process.env.PATH}` };
    }

    // mock jest --listTests for scope verification
    // the skill calls node_modules/.bin/jest directly, so we need to mock that
    if (config.mockListTests !== undefined) {
      const jestBinDir = path.join(tempDir, 'node_modules', '.bin');
      fs.mkdirSync(jestBinDir, { recursive: true });

      if (config.mockListTests === 'fail') {
        // mock jest to fail for --listTests
        fs.writeFileSync(
          path.join(jestBinDir, 'jest'),
          `#!/bin/bash
# fail for --listTests
if [[ "$*" == *"--listTests"* ]]; then
  echo "jest --listTests failed" >&2
  exit 1
fi
# pass through for other commands (shouldn't happen in tests)
exit 1
`,
        );
      } else {
        // mock jest to return configured file list for --listTests
        const fileList = config.mockListTests.join('\n');
        fs.writeFileSync(
          path.join(jestBinDir, 'jest'),
          `#!/bin/bash
# return mock file list for --listTests
if [[ "$*" == *"--listTests"* ]]; then
  echo "${fileList}"
  exit 0
fi
# pass through for other commands (shouldn't happen in tests)
exit 1
`,
        );
      }
      fs.chmodSync(path.join(jestBinDir, 'jest'), '755');
    }

    return { tempDir, env };
  };

  /**
   * .what = sanitize output for stable snapshots
   */
  const sanitizeOutput = (output: string): string => {
    return (
      maskSpinnerTicks(output)
        // sanitize the log stamp of a run -> TIMESTAMP
        .replace(/\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}Z/g, 'TIMESTAMP')
        // sanitize temp paths
        .replace(/\/tmp\/[^/\s]+/g, '/tmp/TEMP')
        // sanitize time values: 1.234s -> X.XXXs, 5s -> Xs
        .replace(/\d+\.\d+s/g, 'X.XXXs')
        .replace(/\((\d+)s\)/g, '(Xs)')
        .replace(/time: (\d+)s/g, 'time: Xs')
        // sanitize worktree paths: /home/.../rhachet-roles-ehmpathy.vlad.xxx/ -> WORKTREE/
        .replace(
          /\/home\/[^/]+\/git\/ehmpathy\/_worktrees\/[^/]+\//g,
          'WORKTREE/',
        )
        // sanitize rhachet versions: rhachet@1.40.7 -> rhachet@X.X.X
        .replace(/rhachet@\d+\.\d+\.\d+/g, 'rhachet@X.X.X')
        // collapse a run of spinner ticks to one. the spinner emits a line
        // per poll, so the count tracks host speed; one tick still pins that
        // it rendered (rule.require.hermetic-tests)
        .replace(/(^[^\n]*💤 inflight \(Xs\)\n)+/gm, '$1')
    );
  };

  // ######################################################################
  // journey 1: unit tests pass
  // ######################################################################
  given('[case1] repo with tests that pass', () => {
    when('[t0] --what unit is called', () => {
      const result = useThen('skill executes', () => {
        const { tempDir, env } = setupFixture({
          packageJson: {
            name: 'test-repo',
            scripts: {
              'test:unit': 'echo "run tests" && exit 0',
            },
          },
          jestConfigs: ['unit'],
          mockListTests: ['/tmp/test-repo/src/example.unit.test.ts'],
          mockNpm: {
            exitCode: 0,
            stdout: '> test-repo@1.0.0 test:unit',
            stderr: `PASS src/example.test.ts
Test Suites: 1 passed, 1 total
Tests:       3 passed, 3 total
Snapshots:   0 total
Time:        0.5 s`,
          },
        });
        return runGitRepoTest({
          tempDir,
          gitRepoTestArgs: ['--what', 'unit'],
          env,
        });
      });

      then('exit code is 0', () => {
        expect(result.exitCode).toBe(0);
      });

      then('output shows lets ride header', () => {
        expect(result.stdout).toContain('lets ride');
      });

      then('output shows passed status', () => {
        expect(result.stdout).toContain('🎉 passed');
      });

      then('output shows stats', () => {
        expect(result.stdout).toContain('stats');
        expect(result.stdout).toContain('suites: 1 files');
        expect(result.stdout).toContain('3 passed, 0 failed, 0 skipped');
      });

      then('output matches snapshot', () => {
        expect(sanitizeOutput(result.stdout)).toMatchSnapshot();
      });
    });
  });

  // ######################################################################
  // journey 2: unit tests fail
  // ######################################################################
  given('[case2] repo with tests that fail', () => {
    when('[t0] --what unit is called', () => {
      const result = useThen('skill executes', () => {
        const { tempDir, env } = setupFixture({
          packageJson: {
            name: 'test-repo',
            scripts: {
              'test:unit': 'jest',
            },
          },
          jestConfigs: ['unit'],
          mockListTests: ['/tmp/test-repo/src/example.unit.test.ts'],
          mockNpm: {
            exitCode: 1,
            stdout: '> test-repo@1.0.0 test:unit',
            stderr: `FAIL src/example.test.ts
  ● Test suite failed to run

Test Suites: 1 failed, 1 total
Tests:       0 passed, 1 failed, 1 total
Snapshots:   0 total
Time:        0.3 s`,
          },
        });
        return runGitRepoTest({
          tempDir,
          gitRepoTestArgs: ['--what', 'unit'],
          env,
        });
      });

      then('exit code is 2', () => {
        expect(result.exitCode).toBe(2);
      });

      then('output shows bummer dude', () => {
        expect(result.stderr).toContain('bummer dude...');
      });

      then('output shows failed status', () => {
        expect(result.stderr).toContain('✋ failed');
      });

      then('output shows tip', () => {
        expect(result.stderr).toContain('tip:');
      });

      then('output matches snapshot', () => {
        expect(sanitizeOutput(result.stderr)).toMatchSnapshot();
      });
    });
  });

  // ######################################################################
  // journey 3: scoped tests
  // ######################################################################
  given('[case3] repo with multiple test files', () => {
    when('[t0] --what unit --scope is called', () => {
      const result = useThen('skill executes', () => {
        const { tempDir, env } = setupFixture({
          packageJson: {
            name: 'test-repo',
            scripts: {
              'test:unit': 'jest',
            },
          },
          jestConfigs: ['unit'],
          testFiles: {
            'src/user.unit.test.ts': `test('user works', () => expect(true).toBe(true));`,
            'src/product.unit.test.ts': `test('product works', () => expect(true).toBe(true));`,
          },
          mockListTests: ['/tmp/test-repo/src/user.unit.test.ts'],
          mockNpm: {
            exitCode: 0,
            stdout: '> test-repo@1.0.0 test:unit',
            stderr: `PASS src/user.unit.test.ts
Test Suites: 1 passed, 1 total
Tests:       2 passed, 2 total
Snapshots:   0 total
Time:        0.2 s
Ran all test suites matched user.`,
          },
        });
        return runGitRepoTest({
          tempDir,
          gitRepoTestArgs: ['--what', 'unit', '--scope', 'user'],
          env,
        });
      });

      then('exit code is 0', () => {
        expect(result.exitCode).toBe(0);
      });

      then('output shows passed', () => {
        expect(result.stdout).toContain('🎉 passed');
      });

      then('output matches snapshot', () => {
        expect(sanitizeOutput(result.stdout)).toMatchSnapshot();
      });
    });
  });

  // ######################################################################
  // journey 4: resnap mode
  // ######################################################################
  given('[case4] repo with snapshot to update', () => {
    when('[t0] --what unit --resnap is called', () => {
      const result = useThen('skill executes', () => {
        const { tempDir, env } = setupFixture({
          packageJson: {
            name: 'test-repo',
            scripts: {
              'test:unit':
                'echo "RESNAP=$RESNAP" && [ "$RESNAP" = "true" ] && exit 0',
            },
          },
          jestConfigs: ['unit'],
          mockListTests: ['/tmp/test-repo/src/example.unit.test.ts'],
          mockNpm: {
            exitCode: 0,
            stdout: 'RESNAP=true',
            stderr: `PASS src/example.test.ts
Test Suites: 1 passed, 1 total
Tests:       1 passed, 1 total
Snapshots:   1 updated, 1 total
Time:        0.3 s`,
          },
        });
        // set RESNAP in env to simulate the skill set
        return runGitRepoTest({
          tempDir,
          gitRepoTestArgs: ['--what', 'unit', '--resnap'],
          env: { ...env, RESNAP: 'true' },
        });
      });

      then('exit code is 0', () => {
        expect(result.exitCode).toBe(0);
      });

      then('output shows passed', () => {
        expect(result.stdout).toContain('🎉 passed');
      });

      then('output matches snapshot', () => {
        expect(sanitizeOutput(result.stdout)).toMatchSnapshot();
      });
    });

    when('[t1] --what unit --resnap fails', () => {
      const result = useThen('skill executes', () => {
        const { tempDir, env } = setupFixture({
          packageJson: {
            name: 'test-repo',
            scripts: {
              'test:unit': 'jest',
            },
          },
          jestConfigs: ['unit'],
          mockListTests: ['/tmp/test-repo/src/example.unit.test.ts'],
          mockNpm: {
            exitCode: 1,
            stdout: 'RESNAP=true',
            stderr: `FAIL src/example.test.ts
  ● snapshot test › should match

    expect(received).toMatchSnapshot()

    Snapshot name: \`snapshot test should match 1\`

    - Snapshot  - 1
    + Received  + 1

    - "expected"
    + "actual"

Test Suites: 1 failed, 1 total
Tests:       0 passed, 1 failed, 1 total
Snapshots:   1 failed, 1 total
Time:        0.4 s`,
          },
        });
        return runGitRepoTest({
          tempDir,
          gitRepoTestArgs: ['--what', 'unit', '--resnap'],
          env: { ...env, RESNAP: 'true' },
        });
      });

      then('exit code is 2', () => {
        expect(result.exitCode).toBe(2);
      });

      then('output shows failed', () => {
        expect(result.stderr).toContain('failed');
      });

      then('output matches snapshot', () => {
        expect(sanitizeOutput(result.stderr)).toMatchSnapshot();
      });
    });

    when('[t2] --what integration --resnap is called', () => {
      const result = useThen('skill executes', () => {
        const { tempDir, env } = setupFixture({
          packageJson: {
            name: 'test-repo',
            scripts: {
              'test:integration': 'jest --config jest.integration.config.js',
            },
          },
          jestConfigs: ['integration'],
          mockKeyrack: true,
          mockListTests: ['/tmp/test-repo/src/api.integration.test.ts'],
          mockNpm: {
            exitCode: 0,
            stdout: 'RESNAP=true',
            stderr: `PASS src/api.integration.test.ts
Test Suites: 1 passed, 1 total
Tests:       2 passed, 2 total
Snapshots:   3 updated, 3 total
Time:        1.2 s`,
          },
        });
        return runGitRepoTest({
          tempDir,
          gitRepoTestArgs: ['--what', 'integration', '--resnap'],
          env: { ...env, RESNAP: 'true' },
        });
      });

      then('exit code is 0', () => {
        expect(result.exitCode).toBe(0);
      });

      then('output shows passed', () => {
        expect(result.stdout).toContain('🎉 passed');
      });

      then('output matches snapshot', () => {
        expect(sanitizeOutput(result.stdout)).toMatchSnapshot();
      });
    });

    when('[t3] --what integration --resnap fails', () => {
      const result = useThen('skill executes', () => {
        const { tempDir, env } = setupFixture({
          packageJson: {
            name: 'test-repo',
            scripts: {
              'test:integration': 'jest --config jest.integration.config.js',
            },
          },
          jestConfigs: ['integration'],
          mockKeyrack: true,
          mockListTests: ['/tmp/test-repo/src/api.integration.test.ts'],
          mockNpm: {
            exitCode: 1,
            stdout: 'RESNAP=true',
            stderr: `FAIL src/api.integration.test.ts
  ● API snapshot › should match response

    expect(received).toMatchSnapshot()

    - Snapshot  - 1
    + Received  + 1

    - {"status": 200}
    + {"status": 500}

Test Suites: 1 failed, 1 total
Tests:       1 failed, 1 total
Snapshots:   1 failed, 1 total
Time:        1.5 s`,
          },
        });
        return runGitRepoTest({
          tempDir,
          gitRepoTestArgs: ['--what', 'integration', '--resnap'],
          env: { ...env, RESNAP: 'true' },
        });
      });

      then('exit code is 2', () => {
        expect(result.exitCode).toBe(2);
      });

      then('output shows failed', () => {
        expect(result.stderr).toContain('failed');
      });

      then('output matches snapshot', () => {
        expect(sanitizeOutput(result.stderr)).toMatchSnapshot();
      });
    });

    when('[t4] --what acceptance --resnap is called', () => {
      const result = useThen('skill executes', () => {
        const { tempDir, env } = setupFixture({
          packageJson: {
            name: 'test-repo',
            scripts: {
              'test:acceptance:locally':
                'jest --config jest.acceptance.config.js',
            },
          },
          jestConfigs: ['acceptance'],
          mockKeyrack: true,
          mockListTests: ['/tmp/test-repo/src/e2e.acceptance.test.ts'],
          mockNpm: {
            exitCode: 0,
            stdout: 'RESNAP=true',
            stderr: `PASS src/e2e.acceptance.test.ts
Test Suites: 1 passed, 1 total
Tests:       3 passed, 3 total
Snapshots:   2 updated, 2 total
Time:        2.5 s`,
          },
        });
        return runGitRepoTest({
          tempDir,
          gitRepoTestArgs: [
            '--what',
            'acceptance',
            '--against',
            'local',
            '--env',
            'test',
            '--resnap',
          ],
          env: { ...env, RESNAP: 'true' },
        });
      });

      then('exit code is 0', () => {
        expect(result.exitCode).toBe(0);
      });

      then('output shows passed', () => {
        expect(result.stdout).toContain('🎉 passed');
      });

      then('output matches snapshot', () => {
        expect(sanitizeOutput(result.stdout)).toMatchSnapshot();
      });
    });

    when('[t5] --what acceptance --resnap fails', () => {
      const result = useThen('skill executes', () => {
        const { tempDir, env } = setupFixture({
          packageJson: {
            name: 'test-repo',
            scripts: {
              'test:acceptance:locally':
                'jest --config jest.acceptance.config.js',
            },
          },
          jestConfigs: ['acceptance'],
          mockKeyrack: true,
          mockListTests: ['/tmp/test-repo/src/e2e.acceptance.test.ts'],
          mockNpm: {
            exitCode: 1,
            stdout: 'RESNAP=true',
            stderr: `FAIL src/e2e.acceptance.test.ts
  ● E2E snapshot › should match page content

    expect(received).toMatchSnapshot()

    - Snapshot  - 1
    + Received  + 1

    - "Welcome to our site"
    + "Error: Page not found"

Test Suites: 1 failed, 1 total
Tests:       1 failed, 1 total
Snapshots:   1 failed, 1 total
Time:        3.1 s`,
          },
        });
        return runGitRepoTest({
          tempDir,
          gitRepoTestArgs: [
            '--what',
            'acceptance',
            '--against',
            'local',
            '--env',
            'test',
            '--resnap',
          ],
          env: { ...env, RESNAP: 'true' },
        });
      });

      then('exit code is 2', () => {
        expect(result.exitCode).toBe(2);
      });

      then('output shows failed', () => {
        expect(result.stderr).toContain('failed');
      });

      then('output matches snapshot', () => {
        expect(sanitizeOutput(result.stderr)).toMatchSnapshot();
      });
    });
  });

  // ######################################################################
  // journey 5: integration with keyrack (mocked)
  // ######################################################################
  given('[case5] repo with integration tests', () => {
    when('[t0] --what integration is called', () => {
      const result = useThen('skill executes', () => {
        const { tempDir, env } = setupFixture({
          packageJson: {
            name: 'test-repo',
            scripts: {
              'test:integration': 'jest --config jest.integration.config.js',
            },
          },
          jestConfigs: ['integration'],
          mockKeyrack: true,
          mockListTests: ['/tmp/test-repo/src/api.integration.test.ts'],
          mockNpm: {
            exitCode: 0,
            stdout: '> test-repo@1.0.0 test:integration',
            stderr: `PASS src/api.integration.test.ts
Test Suites: 1 passed, 1 total
Tests:       5 passed, 5 total
Snapshots:   0 total
Time:        2.1 s`,
          },
        });
        return runGitRepoTest({
          tempDir,
          gitRepoTestArgs: ['--what', 'integration'],
          env,
        });
      });

      then('exit code is 0', () => {
        expect(result.exitCode).toBe(0);
      });

      then('output shows keyrack unlock', () => {
        expect(result.stdout).toContain('keyrack:');
      });

      then('output shows passed', () => {
        expect(result.stdout).toContain('🎉 passed');
      });

      then('output matches snapshot', () => {
        expect(sanitizeOutput(result.stdout)).toMatchSnapshot();
      });
    });

    when('[t1] --what integration fails', () => {
      const result = useThen('skill executes', () => {
        const { tempDir, env } = setupFixture({
          packageJson: {
            name: 'test-repo',
            scripts: {
              'test:integration': 'jest --config jest.integration.config.js',
            },
          },
          jestConfigs: ['integration'],
          mockKeyrack: true,
          mockNpm: {
            exitCode: 1,
            stdout: '> test-repo@1.0.0 test:integration',
            stderr: `FAIL src/api.integration.test.ts
  ● API tests › should connect to database

    Connection refused

Test Suites: 1 failed, 1 total
Tests:       0 passed, 1 failed, 1 total
Snapshots:   0 total
Time:        1.8 s`,
          },
        });
        return runGitRepoTest({
          tempDir,
          gitRepoTestArgs: ['--what', 'integration'],
          env,
        });
      });

      then('exit code is 2', () => {
        expect(result.exitCode).toBe(2);
      });

      then('output shows failed', () => {
        expect(result.stderr).toContain('failed');
      });

      then('output matches snapshot', () => {
        expect(sanitizeOutput(result.stderr)).toMatchSnapshot();
      });
    });

    when('[t2] --what integration keyrack unlock fails', () => {
      const result = useThen('skill executes', () => {
        const { tempDir, env } = setupFixture({
          packageJson: {
            name: 'test-repo',
            scripts: {
              'test:integration': 'jest --config jest.integration.config.js',
            },
          },
          jestConfigs: ['integration'],
          mockKeyrackFail: true,
        });
        return runGitRepoTest({
          tempDir,
          gitRepoTestArgs: ['--what', 'integration'],
          env,
        });
      });

      then('exit code is 1 (keyrack exit code pass-through)', () => {
        expect(result.exitCode).toBe(1);
      });

      then('output shows keyrack error', () => {
        expect(result.stderr).toMatch(/keyrack|unlock|failed|vault/i);
      });

      then('output matches snapshot', () => {
        expect(sanitizeOutput(result.stderr)).toMatchSnapshot();
      });
    });
  });

  // ######################################################################
  // journey 6: no tests match scope
  // ######################################################################
  given('[case6] repo with no matched tests', () => {
    when('[t0] --what unit --scope with no matches is called', () => {
      const result = useThen('skill executes', () => {
        const { tempDir, env } = setupFixture({
          packageJson: {
            name: 'test-repo',
            scripts: {
              'test:unit': 'jest',
            },
          },
          jestConfigs: ['unit'],
          mockListTests: [], // no files match scope
          mockNpm: {
            exitCode: 1,
            stdout: '',
            stderr: `No tests found, exit with code 1
Run with \`--passWithNoTests\` to exit with code 0
No tests found related to files changed since last commit.`,
          },
        });
        return runGitRepoTest({
          tempDir,
          gitRepoTestArgs: ['--what', 'unit', '--scope', 'nonexistent'],
          env,
        });
      });

      then('exit code is 2', () => {
        expect(result.exitCode).toBe(2);
      });

      then('output shows constraint error', () => {
        expect(result.stderr).toContain('constraint');
      });

      then('output matches snapshot', () => {
        expect(sanitizeOutput(result.stderr)).toMatchSnapshot();
      });
    });
  });

  // ######################################################################
  // journey 7: absent command
  // ######################################################################
  given('[case7] repo without test command', () => {
    when('[t0] --what unit is called', () => {
      const result = useThen('skill executes', () => {
        const { tempDir, env } = setupFixture({
          packageJson: {
            name: 'test-repo',
            scripts: {
              build: 'tsc',
              // no test:unit command
            },
          },
        });
        return runGitRepoTest({
          tempDir,
          gitRepoTestArgs: ['--what', 'unit'],
          env,
        });
      });

      then('exit code is 2', () => {
        expect(result.exitCode).toBe(2);
      });

      then('output shows constraint error', () => {
        expect(result.stderr).toContain('constraint');
      });

      then('output shows hint about test command', () => {
        expect(result.stderr).toContain('test:unit');
      });

      then('output matches snapshot', () => {
        expect(sanitizeOutput(result.stderr)).toMatchSnapshot();
      });
    });
  });

  // ######################################################################
  // journey 8: passthrough args
  // ######################################################################
  given('[case8] repo with tests that need extra args', () => {
    when('[t0] --what unit -- --verbose is called', () => {
      const result = useThen('skill executes', () => {
        const { tempDir, env } = setupFixture({
          packageJson: {
            name: 'test-repo',
            scripts: {
              'test:unit': 'jest',
            },
          },
          jestConfigs: ['unit'],
          mockNpm: {
            exitCode: 0,
            stdout: '> test-repo@1.0.0 test:unit -- --verbose',
            stderr: `PASS src/example.test.ts
  example test
    ✓ should pass (1 ms)

Test Suites: 1 passed, 1 total
Tests:       1 passed, 1 total
Snapshots:   0 total
Time:        0.2 s`,
          },
        });
        return runGitRepoTest({
          tempDir,
          gitRepoTestArgs: ['--what', 'unit', '--', '--verbose'],
          env,
        });
      });

      then('exit code is 0', () => {
        expect(result.exitCode).toBe(0);
      });

      then('output shows passed', () => {
        expect(result.stdout).toContain('🎉 passed');
      });

      then('output matches snapshot', () => {
        expect(sanitizeOutput(result.stdout)).toMatchSnapshot();
      });
    });
  });

  // ######################################################################
  // journey 9: lint ignores scope/resnap flags
  // ######################################################################
  given('[case9] repo with lint command', () => {
    when('[t0] --what lint --scope --resnap is called', () => {
      const result = useThen('skill executes', () => {
        const { tempDir, env } = setupFixture({
          packageJson: {
            name: 'test-repo',
            scripts: {
              'test:lint': 'eslint .',
            },
          },
          mockNpm: {
            exitCode: 0,
            stdout: '> test-repo@1.0.0 test:lint',
            stderr: '',
          },
        });
        return runGitRepoTest({
          tempDir,
          gitRepoTestArgs: ['--what', 'lint', '--scope', 'src', '--resnap'],
          env,
        });
      });

      then('exit code is 0', () => {
        expect(result.exitCode).toBe(0);
      });

      then('output shows passed', () => {
        expect(result.stdout).toContain('🎉 passed');
      });

      then('output does not show stats', () => {
        // lint should not show jest stats
        expect(result.stderr).not.toContain('suites:');
      });

      then('output matches snapshot', () => {
        expect(sanitizeOutput(result.stdout)).toMatchSnapshot();
      });
    });

    when('[t1] --what lint fails', () => {
      const result = useThen('skill executes', () => {
        const { tempDir, env } = setupFixture({
          packageJson: {
            name: 'test-repo',
            scripts: {
              'test:lint': 'eslint .',
            },
          },
          mockNpm: {
            exitCode: 1,
            stdout: '> test-repo@1.0.0 test:lint',
            stderr: `
/src/index.ts
  1:1  error  Unexpected console statement  no-console
  5:3  error  'unused' is defined but never used  @typescript-eslint/no-unused-vars

✖ 2 problems (2 errors, 0 warnings)`,
          },
        });
        return runGitRepoTest({
          tempDir,
          gitRepoTestArgs: ['--what', 'lint'],
          env,
        });
      });

      then('exit code is 2', () => {
        expect(result.exitCode).toBe(2);
      });

      then('output shows failed', () => {
        expect(result.stderr).toContain('failed');
      });

      then('output matches snapshot', () => {
        expect(sanitizeOutput(result.stderr)).toMatchSnapshot();
      });
    });
  });

  // ######################################################################
  // journey 10: acceptance tests (with keyrack)
  // ######################################################################
  given('[case10] repo with acceptance tests', () => {
    when('[t0] --what acceptance is called', () => {
      const result = useThen('skill executes', () => {
        const { tempDir, env } = setupFixture({
          packageJson: {
            name: 'test-repo',
            scripts: {
              'test:acceptance:locally':
                'jest --config=jest.acceptance.config.js',
            },
          },
          jestConfigs: ['acceptance'],
          mockKeyrack: true,
          mockNpm: {
            exitCode: 0,
            stdout: '> test-repo@1.0.0 test:acceptance:locally',
            stderr: `PASS src/example.acceptance.test.ts
Test Suites: 2 passed, 2 total
Tests:       8 passed, 8 total
Snapshots:   0 total
Time:        4.5 s`,
          },
        });
        return runGitRepoTest({
          tempDir,
          gitRepoTestArgs: [
            '--what',
            'acceptance',
            '--against',
            'local',
            '--env',
            'test',
          ],
          env,
        });
      });

      then('exit code is 0', () => {
        expect(result.exitCode).toBe(0);
      });

      then('output shows keyrack unlock', () => {
        expect(result.stdout).toContain('keyrack: unlocked ehmpath/test');
      });

      then('output shows passed', () => {
        expect(result.stdout).toContain('🎉 passed');
      });

      then('output shows stats', () => {
        expect(result.stdout).toContain('suites:');
        expect(result.stdout).toContain('tests:');
      });

      then('output matches snapshot', () => {
        expect(sanitizeOutput(result.stdout)).toMatchSnapshot();
      });
    });

    when('[t1] --what acceptance fails', () => {
      const result = useThen('skill executes', () => {
        const { tempDir, env } = setupFixture({
          packageJson: {
            name: 'test-repo',
            scripts: {
              'test:acceptance:locally':
                'jest --config=jest.acceptance.config.js',
            },
          },
          jestConfigs: ['acceptance'],
          mockKeyrack: true,
          mockNpm: {
            exitCode: 1,
            stdout: '> test-repo@1.0.0 test:acceptance:locally',
            stderr: `FAIL src/e2e.acceptance.test.ts
  ● E2E tests › should complete checkout flow

    Timeout - Async callback was not invoked within 30000 ms

Test Suites: 1 failed, 1 total
Tests:       0 passed, 1 failed, 1 total
Snapshots:   0 total
Time:        32.1 s`,
          },
        });
        return runGitRepoTest({
          tempDir,
          gitRepoTestArgs: [
            '--what',
            'acceptance',
            '--against',
            'local',
            '--env',
            'test',
          ],
          env,
        });
      });

      then('exit code is 2', () => {
        expect(result.exitCode).toBe(2);
      });

      then('output shows failed', () => {
        expect(result.stderr).toContain('failed');
      });

      then('output matches snapshot', () => {
        expect(sanitizeOutput(result.stderr)).toMatchSnapshot();
      });
    });

    when('[t2] --what acceptance keyrack unlock fails', () => {
      const result = useThen('skill executes', () => {
        const { tempDir, env } = setupFixture({
          packageJson: {
            name: 'test-repo',
            scripts: {
              'test:acceptance:locally':
                'jest --config=jest.acceptance.config.js',
            },
          },
          jestConfigs: ['acceptance'],
          mockKeyrackFail: true,
        });
        return runGitRepoTest({
          tempDir,
          gitRepoTestArgs: [
            '--what',
            'acceptance',
            '--against',
            'local',
            '--env',
            'test',
          ],
          env,
        });
      });

      then('exit code is 1 (keyrack exit code pass-through)', () => {
        expect(result.exitCode).toBe(1);
      });

      then('output shows keyrack error', () => {
        expect(result.stderr).toMatch(/keyrack|unlock|failed|vault/i);
      });

      then('output matches snapshot', () => {
        expect(sanitizeOutput(result.stderr)).toMatchSnapshot();
      });
    });

    when('[t3] --what acceptance --scope is called', () => {
      const result = useThen('skill executes', () => {
        const { tempDir, env } = setupFixture({
          packageJson: {
            name: 'test-repo',
            scripts: {
              'test:acceptance:locally':
                'jest --config=jest.acceptance.config.js',
            },
          },
          jestConfigs: ['acceptance'],
          testFiles: {
            'src/checkout.acceptance.test.ts': `test('checkout works', () => expect(true).toBe(true));`,
            'src/login.acceptance.test.ts': `test('login works', () => expect(true).toBe(true));`,
          },
          mockKeyrack: true,
          mockListTests: ['src/checkout.acceptance.test.ts'],
          mockNpm: {
            exitCode: 0,
            stdout: '> test-repo@1.0.0 test:acceptance:locally',
            stderr: `PASS src/checkout.acceptance.test.ts
Test Suites: 1 passed, 1 total
Tests:       1 passed, 1 total
Snapshots:   0 total
Time:        2.3 s
Ran all test suites matched checkout.`,
          },
        });
        return runGitRepoTest({
          tempDir,
          gitRepoTestArgs: [
            '--what',
            'acceptance',
            '--against',
            'local',
            '--env',
            'test',
            '--scope',
            'checkout',
          ],
          env,
        });
      });

      then('exit code is 0', () => {
        expect(result.exitCode).toBe(0);
      });

      then('output shows passed', () => {
        expect(result.stdout).toContain('🎉 passed');
      });

      then('output matches snapshot', () => {
        expect(sanitizeOutput(result.stdout)).toMatchSnapshot();
      });
    });
  });

  // ######################################################################
  // journey 11: --what all runs all test types
  // ######################################################################
  given('[case11] repo with all test commands', () => {
    when('[t0] --what all is called and all pass', () => {
      const result = useThen('skill executes', () => {
        const tempDir = genTempDir({ slug: 'git-repo-test', git: true });

        fs.writeFileSync(
          path.join(tempDir, 'package.json'),
          JSON.stringify(
            {
              name: 'test-repo',
              scripts: {
                'test:lint': 'eslint .',
                'test:unit': 'jest --config=jest.unit.config.js',
                'test:integration': 'jest --config=jest.integration.config.js',
                'test:acceptance:locally':
                  'jest --config=jest.acceptance.config.js',
              },
            },
            null,
            2,
          ),
        );

        // create jest config files (required by skill validation)
        for (const configType of ['unit', 'integration', 'acceptance']) {
          fs.writeFileSync(
            path.join(tempDir, `jest.${configType}.config.ts`),
            `module.exports = { testMatch: ['**/*.${configType}.test.ts'] };`,
          );
        }

        // lookup real rhx path BEFORE PATH is modified (to avoid mock self-reference)
        const realRhxPath = spawnSync('which', ['rhx'], {
          encoding: 'utf-8',
        }).stdout.trim();

        // create mock npm that tracks calls and returns success for all
        const fakeBinDir = path.join(tempDir, '.fakebin');
        fs.mkdirSync(fakeBinDir, { recursive: true });

        fs.writeFileSync(
          path.join(fakeBinDir, 'npm'),
          `#!/bin/bash
# track which test type was called
if [[ "$*" == *"test:lint"* ]]; then
  echo "lint passed" >&2
  exit 0
elif [[ "$*" == *"test:unit"* ]]; then
  echo "Test Suites: 3 passed, 3 total
Tests: 10 passed, 10 total
Time: 1.5 s" >&2
  exit 0
elif [[ "$*" == *"test:integration"* ]]; then
  echo "Test Suites: 2 passed, 2 total
Tests: 5 passed, 5 total
Time: 3.0 s" >&2
  exit 0
elif [[ "$*" == *"test:acceptance:locally"* ]]; then
  echo "Test Suites: 1 passed, 1 total
Tests: 2 passed, 2 total
Time: 2.0 s" >&2
  exit 0
fi
exit 1
`,
        );
        fs.chmodSync(path.join(fakeBinDir, 'npm'), '755');

        // mock pnpm too (npm shell function may delegate to pnpm)
        fs.copyFileSync(
          path.join(fakeBinDir, 'npm'),
          path.join(fakeBinDir, 'pnpm'),
        );
        fs.chmodSync(path.join(fakeBinDir, 'pnpm'), '755');

        // mock keyrack
        fs.writeFileSync(
          path.join(fakeBinDir, 'rhx'),
          `#!/bin/bash
if [[ "$1" == "keyrack" && "$2" == "unlock" ]]; then
  echo "unlocked ehmpath/test"
  exit 0
fi
# pass through to real rhx (use absolute path to avoid recursion)
exec "${realRhxPath}" "$@"
`,
        );
        fs.chmodSync(path.join(fakeBinDir, 'rhx'), '755');

        const env = {
          ...process.env,
          PATH: `${fakeBinDir}:${process.env.PATH}`,
        };

        return runGitRepoTest({
          tempDir,
          gitRepoTestArgs: [
            '--what',
            'all',
            '--against',
            'local',
            '--env',
            'test',
          ],
          env,
        });
      });

      then('exit code is 0', () => {
        expect(result.exitCode).toBe(0);
      });

      then('output shows lets ride header (multi-mode)', () => {
        // multi-mode shows "lets ride..." header, individual types show "passed"
        expect(result.stdout).toContain('lets ride...');
      });

      then('output shows all test types completed', () => {
        // each test type has its own shell header in multi-mode
        expect(result.stdout).toContain('--what lint');
        expect(result.stdout).toContain('--what unit');
        expect(result.stdout).toContain('--what integration');
        expect(result.stdout).toContain('--what acceptance');
        // all should show passed (emoji varies: 🎉)
        expect(result.stdout).toMatch(/passed/);
      });

      then('output matches snapshot', () => {
        expect(sanitizeOutput(result.stdout)).toMatchSnapshot();
      });
    });

    when('[t1] --what all is called and lint fails', () => {
      const result = useThen('skill executes', () => {
        const tempDir = genTempDir({ slug: 'git-repo-test', git: true });

        fs.writeFileSync(
          path.join(tempDir, 'package.json'),
          JSON.stringify(
            {
              name: 'test-repo',
              scripts: {
                'test:lint': 'eslint .',
                'test:unit': 'jest --config=jest.unit.config.js',
                'test:integration': 'jest --config=jest.integration.config.js',
                'test:acceptance:locally':
                  'jest --config=jest.acceptance.config.js',
              },
            },
            null,
            2,
          ),
        );

        // create jest config files (required by skill validation)
        for (const configType of ['unit', 'integration', 'acceptance']) {
          fs.writeFileSync(
            path.join(tempDir, `jest.${configType}.config.ts`),
            `module.exports = { testMatch: ['**/*.${configType}.test.ts'] };`,
          );
        }

        // mock npm: lint fails
        const fakeBinDir = path.join(tempDir, '.fakebin');
        fs.mkdirSync(fakeBinDir, { recursive: true });

        fs.writeFileSync(
          path.join(fakeBinDir, 'npm'),
          `#!/bin/bash
if [[ "$*" == *"test:lint"* ]]; then
  echo "5 problems (3 errors, 2 warnings)" >&2
  exit 1
fi
exit 0
`,
        );
        fs.chmodSync(path.join(fakeBinDir, 'npm'), '755');
        // mock pnpm too (npm shell function may delegate to pnpm)
        fs.copyFileSync(
          path.join(fakeBinDir, 'npm'),
          path.join(fakeBinDir, 'pnpm'),
        );
        fs.chmodSync(path.join(fakeBinDir, 'pnpm'), '755');

        const env = {
          ...process.env,
          PATH: `${fakeBinDir}:${process.env.PATH}`,
        };

        return runGitRepoTest({
          tempDir,
          gitRepoTestArgs: [
            '--what',
            'all',
            '--against',
            'local',
            '--env',
            'test',
          ],
          env,
        });
      });

      then('exit code is 2', () => {
        expect(result.exitCode).toBe(2);
      });

      then('output shows lint failed', () => {
        // lint shell header should be in output
        expect(result.stderr).toContain('--what lint');
        // and it should show failed (emoji varies: ✋)
        expect(result.stderr).toMatch(/failed/);
      });

      then('output does not show unit or other types', () => {
        // fail-fast: should not run subsequent types
        expect(result.stderr).not.toContain('--what unit');
        expect(result.stderr).not.toContain('--what integration');
      });

      then('output matches snapshot', () => {
        expect(sanitizeOutput(result.stderr)).toMatchSnapshot();
      });
    });

    when('[t2] --what all unit fails (after lint passes)', () => {
      const result = useThen('skill executes', () => {
        const tempDir = genTempDir({ slug: 'git-repo-test', git: true });

        fs.writeFileSync(
          path.join(tempDir, 'package.json'),
          JSON.stringify(
            {
              name: 'test-repo',
              scripts: {
                'test:lint': 'eslint .',
                'test:unit': 'jest --config=jest.unit.config.js',
                'test:integration': 'jest --config=jest.integration.config.js',
                'test:acceptance:locally':
                  'jest --config=jest.acceptance.config.js',
              },
            },
            null,
            2,
          ),
        );

        for (const configType of ['unit', 'integration', 'acceptance']) {
          fs.writeFileSync(
            path.join(tempDir, `jest.${configType}.config.ts`),
            `module.exports = { testMatch: ['**/*.${configType}.test.ts'] };`,
          );
        }

        // lookup real rhx path BEFORE PATH is modified (to avoid mock self-reference)
        const realRhxPath = spawnSync('which', ['rhx'], {
          encoding: 'utf-8',
        }).stdout.trim();

        const fakeBinDir = path.join(tempDir, '.fakebin');
        fs.mkdirSync(fakeBinDir, { recursive: true });

        fs.writeFileSync(
          path.join(fakeBinDir, 'npm'),
          `#!/bin/bash
if [[ "$*" == *"test:lint"* ]]; then
  exit 0
elif [[ "$*" == *"test:unit"* ]]; then
  echo "Test Suites: 1 failed, 1 total" >&2
  exit 1
fi
exit 0
`,
        );
        fs.chmodSync(path.join(fakeBinDir, 'npm'), '755');
        // mock pnpm too (npm shell function may delegate to pnpm)
        fs.copyFileSync(
          path.join(fakeBinDir, 'npm'),
          path.join(fakeBinDir, 'pnpm'),
        );
        fs.chmodSync(path.join(fakeBinDir, 'pnpm'), '755');

        fs.writeFileSync(
          path.join(fakeBinDir, 'rhx'),
          `#!/bin/bash
if [[ "$1" == "keyrack" && "$2" == "unlock" ]]; then
  echo "unlocked ehmpath/test"
  exit 0
fi
# pass through to real rhx (use absolute path to avoid recursion)
exec "${realRhxPath}" "$@"
`,
        );
        fs.chmodSync(path.join(fakeBinDir, 'rhx'), '755');

        const env = {
          ...process.env,
          PATH: `${fakeBinDir}:${process.env.PATH}`,
        };

        return runGitRepoTest({
          tempDir,
          gitRepoTestArgs: [
            '--what',
            'all',
            '--against',
            'local',
            '--env',
            'test',
          ],
          env,
        });
      });

      then('exit code is 2', () => {
        expect(result.exitCode).toBe(2);
      });

      then('output shows unit failed', () => {
        expect(result.stderr).toContain('--what unit');
        expect(result.stderr).toMatch(/failed/);
      });

      then('output does not show integration or acceptance', () => {
        expect(result.stderr).not.toContain('--what integration');
        expect(result.stderr).not.toContain('--what acceptance');
      });

      then('output matches snapshot', () => {
        expect(sanitizeOutput(result.stderr)).toMatchSnapshot();
      });
    });

    when('[t3] --what all integration fails (after lint+unit pass)', () => {
      const result = useThen('skill executes', () => {
        const tempDir = genTempDir({ slug: 'git-repo-test', git: true });

        fs.writeFileSync(
          path.join(tempDir, 'package.json'),
          JSON.stringify(
            {
              name: 'test-repo',
              scripts: {
                'test:lint': 'eslint .',
                'test:unit': 'jest --config=jest.unit.config.js',
                'test:integration': 'jest --config=jest.integration.config.js',
                'test:acceptance:locally':
                  'jest --config=jest.acceptance.config.js',
              },
            },
            null,
            2,
          ),
        );

        for (const configType of ['unit', 'integration', 'acceptance']) {
          fs.writeFileSync(
            path.join(tempDir, `jest.${configType}.config.ts`),
            `module.exports = { testMatch: ['**/*.${configType}.test.ts'] };`,
          );
        }

        // lookup real rhx path BEFORE PATH is modified (to avoid mock self-reference)
        const realRhxPath = spawnSync('which', ['rhx'], {
          encoding: 'utf-8',
        }).stdout.trim();

        const fakeBinDir = path.join(tempDir, '.fakebin');
        fs.mkdirSync(fakeBinDir, { recursive: true });

        fs.writeFileSync(
          path.join(fakeBinDir, 'npm'),
          `#!/bin/bash
if [[ "$*" == *"test:lint"* ]]; then
  exit 0
elif [[ "$*" == *"test:unit"* ]]; then
  echo "Test Suites: 1 passed, 1 total" >&2
  exit 0
elif [[ "$*" == *"test:integration"* ]]; then
  echo "Test Suites: 1 failed, 1 total" >&2
  exit 1
fi
exit 0
`,
        );
        fs.chmodSync(path.join(fakeBinDir, 'npm'), '755');
        // mock pnpm too (npm shell function may delegate to pnpm)
        fs.copyFileSync(
          path.join(fakeBinDir, 'npm'),
          path.join(fakeBinDir, 'pnpm'),
        );
        fs.chmodSync(path.join(fakeBinDir, 'pnpm'), '755');

        fs.writeFileSync(
          path.join(fakeBinDir, 'rhx'),
          `#!/bin/bash
if [[ "$1" == "keyrack" && "$2" == "unlock" ]]; then
  echo "unlocked ehmpath/test"
  exit 0
fi
# pass through to real rhx (use absolute path to avoid recursion)
exec "${realRhxPath}" "$@"
`,
        );
        fs.chmodSync(path.join(fakeBinDir, 'rhx'), '755');

        const env = {
          ...process.env,
          PATH: `${fakeBinDir}:${process.env.PATH}`,
        };

        return runGitRepoTest({
          tempDir,
          gitRepoTestArgs: [
            '--what',
            'all',
            '--against',
            'local',
            '--env',
            'test',
          ],
          env,
        });
      });

      then('exit code is 2', () => {
        expect(result.exitCode).toBe(2);
      });

      then('output shows integration failed', () => {
        expect(result.stderr).toContain('--what integration');
        expect(result.stderr).toMatch(/failed/);
      });

      then('output does not show acceptance', () => {
        expect(result.stderr).not.toContain('--what acceptance');
      });

      then('output matches snapshot', () => {
        expect(sanitizeOutput(result.stderr)).toMatchSnapshot();
      });
    });

    when(
      '[t4] --what all acceptance fails (after lint+unit+integration pass)',
      () => {
        const result = useThen('skill executes', () => {
          const tempDir = genTempDir({ slug: 'git-repo-test', git: true });

          fs.writeFileSync(
            path.join(tempDir, 'package.json'),
            JSON.stringify(
              {
                name: 'test-repo',
                scripts: {
                  'test:lint': 'eslint .',
                  'test:unit': 'jest --config=jest.unit.config.js',
                  'test:integration':
                    'jest --config=jest.integration.config.js',
                  'test:acceptance:locally':
                    'jest --config=jest.acceptance.config.js',
                },
              },
              null,
              2,
            ),
          );

          for (const configType of ['unit', 'integration', 'acceptance']) {
            fs.writeFileSync(
              path.join(tempDir, `jest.${configType}.config.ts`),
              `module.exports = { testMatch: ['**/*.${configType}.test.ts'] };`,
            );
          }

          // lookup real rhx path BEFORE PATH is modified (to avoid mock self-reference)
          const realRhxPath = spawnSync('which', ['rhx'], {
            encoding: 'utf-8',
          }).stdout.trim();

          const fakeBinDir = path.join(tempDir, '.fakebin');
          fs.mkdirSync(fakeBinDir, { recursive: true });

          fs.writeFileSync(
            path.join(fakeBinDir, 'npm'),
            `#!/bin/bash
if [[ "$*" == *"test:lint"* ]]; then
  exit 0
elif [[ "$*" == *"test:unit"* ]]; then
  echo "Test Suites: 1 passed, 1 total" >&2
  exit 0
elif [[ "$*" == *"test:integration"* ]]; then
  echo "Test Suites: 1 passed, 1 total" >&2
  exit 0
elif [[ "$*" == *"test:acceptance:locally"* ]]; then
  echo "Test Suites: 1 failed, 1 total" >&2
  exit 1
fi
exit 0
`,
          );
          fs.chmodSync(path.join(fakeBinDir, 'npm'), '755');
          // mock pnpm too (npm shell function may delegate to pnpm)
          fs.copyFileSync(
            path.join(fakeBinDir, 'npm'),
            path.join(fakeBinDir, 'pnpm'),
          );
          fs.chmodSync(path.join(fakeBinDir, 'pnpm'), '755');

          fs.writeFileSync(
            path.join(fakeBinDir, 'rhx'),
            `#!/bin/bash
if [[ "$1" == "keyrack" && "$2" == "unlock" ]]; then
  echo "unlocked ehmpath/test"
  exit 0
fi
# pass through to real rhx (use absolute path to avoid recursion)
exec "${realRhxPath}" "$@"
`,
          );
          fs.chmodSync(path.join(fakeBinDir, 'rhx'), '755');

          const env = {
            ...process.env,
            PATH: `${fakeBinDir}:${process.env.PATH}`,
          };

          return runGitRepoTest({
            tempDir,
            gitRepoTestArgs: [
              '--what',
              'all',
              '--against',
              'local',
              '--env',
              'test',
            ],
            env,
          });
        });

        then('exit code is 2', () => {
          expect(result.exitCode).toBe(2);
        });

        then('output shows acceptance failed', () => {
          expect(result.stderr).toContain('--what acceptance');
          expect(result.stderr).toMatch(/failed/);
        });

        then('output matches snapshot', () => {
          expect(sanitizeOutput(result.stderr)).toMatchSnapshot();
        });
      },
    );
  });

  // ######################################################################
  // journey 12: thorough mode
  // ######################################################################
  given('[case12] repo with tests to run thorough', () => {
    when('[t0] --what unit --thorough is called', () => {
      const result = useThen('skill executes', () => {
        const { tempDir, env } = setupFixture({
          packageJson: {
            name: 'test-repo',
            scripts: {
              'test:unit': 'jest',
            },
          },
          jestConfigs: ['unit'],
          mockNpm: {
            exitCode: 0,
            stdout: '> test-repo@1.0.0 test:unit',
            stderr: `PASS src/example.test.ts
Test Suites: 5 passed, 5 total
Tests:       20 passed, 20 total
Snapshots:   0 total
Time:        3.5 s`,
          },
        });
        return runGitRepoTest({
          tempDir,
          gitRepoTestArgs: ['--what', 'unit', '--thorough'],
          env: { ...env, THOROUGH: 'true' },
        });
      });

      then('exit code is 0', () => {
        expect(result.exitCode).toBe(0);
      });

      then('output shows passed', () => {
        expect(result.stdout).toContain('🎉 passed');
      });

      then('output matches snapshot', () => {
        expect(sanitizeOutput(result.stdout)).toMatchSnapshot();
      });
    });

    when('[t1] --what unit --thorough fails', () => {
      const result = useThen('skill executes', () => {
        const { tempDir, env } = setupFixture({
          packageJson: {
            name: 'test-repo',
            scripts: {
              'test:unit': 'jest',
            },
          },
          jestConfigs: ['unit'],
          mockNpm: {
            exitCode: 1,
            stdout: '> test-repo@1.0.0 test:unit',
            stderr: `FAIL src/thorough.test.ts
  ● thorough tests › should pass all cases

    expect(received).toBe(expected)

    Expected: true
    Received: false

Test Suites: 1 failed, 5 total
Tests:       1 failed, 19 passed, 20 total
Snapshots:   0 total
Time:        4.2 s`,
          },
        });
        return runGitRepoTest({
          tempDir,
          gitRepoTestArgs: ['--what', 'unit', '--thorough'],
          env: { ...env, THOROUGH: 'true' },
        });
      });

      then('exit code is 2', () => {
        expect(result.exitCode).toBe(2);
      });

      then('output shows failed', () => {
        expect(result.stderr).toContain('failed');
      });

      then('output matches snapshot', () => {
        expect(sanitizeOutput(result.stderr)).toMatchSnapshot();
      });
    });

    when('[t2] --what integration --thorough is called', () => {
      const result = useThen('skill executes', () => {
        const { tempDir, env } = setupFixture({
          packageJson: {
            name: 'test-repo',
            scripts: {
              'test:integration': 'jest --config jest.integration.config.js',
            },
          },
          jestConfigs: ['integration'],
          mockKeyrack: true,
          mockNpm: {
            exitCode: 0,
            stdout: '> test-repo@1.0.0 test:integration',
            stderr: `PASS src/api.integration.test.ts
Test Suites: 3 passed, 3 total
Tests:       15 passed, 15 total
Snapshots:   0 total
Time:        8.5 s`,
          },
        });
        return runGitRepoTest({
          tempDir,
          gitRepoTestArgs: ['--what', 'integration', '--thorough'],
          env: { ...env, THOROUGH: 'true' },
        });
      });

      then('exit code is 0', () => {
        expect(result.exitCode).toBe(0);
      });

      then('output shows passed', () => {
        expect(result.stdout).toContain('🎉 passed');
      });

      then('output matches snapshot', () => {
        expect(sanitizeOutput(result.stdout)).toMatchSnapshot();
      });
    });

    when('[t3] --what integration --thorough fails', () => {
      const result = useThen('skill executes', () => {
        const { tempDir, env } = setupFixture({
          packageJson: {
            name: 'test-repo',
            scripts: {
              'test:integration': 'jest --config jest.integration.config.js',
            },
          },
          jestConfigs: ['integration'],
          mockKeyrack: true,
          mockNpm: {
            exitCode: 1,
            stdout: '> test-repo@1.0.0 test:integration',
            stderr: `FAIL src/db.integration.test.ts
  ● DB tests › should handle thorough connection pool

    Connection pool exhausted

Test Suites: 1 failed, 3 total
Tests:       1 failed, 14 passed, 15 total
Snapshots:   0 total
Time:        9.2 s`,
          },
        });
        return runGitRepoTest({
          tempDir,
          gitRepoTestArgs: ['--what', 'integration', '--thorough'],
          env: { ...env, THOROUGH: 'true' },
        });
      });

      then('exit code is 2', () => {
        expect(result.exitCode).toBe(2);
      });

      then('output shows failed', () => {
        expect(result.stderr).toContain('failed');
      });

      then('output matches snapshot', () => {
        expect(sanitizeOutput(result.stderr)).toMatchSnapshot();
      });
    });

    when('[t4] --what acceptance --thorough is called', () => {
      const result = useThen('skill executes', () => {
        const { tempDir, env } = setupFixture({
          packageJson: {
            name: 'test-repo',
            scripts: {
              'test:acceptance:locally':
                'jest --config jest.acceptance.config.js',
            },
          },
          jestConfigs: ['acceptance'],
          mockKeyrack: true,
          mockNpm: {
            exitCode: 0,
            stdout: '> test-repo@1.0.0 test:acceptance:locally',
            stderr: `PASS src/e2e.acceptance.test.ts
Test Suites: 2 passed, 2 total
Tests:       10 passed, 10 total
Snapshots:   0 total
Time:        12.5 s`,
          },
        });
        return runGitRepoTest({
          tempDir,
          gitRepoTestArgs: [
            '--what',
            'acceptance',
            '--against',
            'local',
            '--env',
            'test',
            '--thorough',
          ],
          env: { ...env, THOROUGH: 'true' },
        });
      });

      then('exit code is 0', () => {
        expect(result.exitCode).toBe(0);
      });

      then('output shows passed', () => {
        expect(result.stdout).toContain('🎉 passed');
      });

      then('output matches snapshot', () => {
        expect(sanitizeOutput(result.stdout)).toMatchSnapshot();
      });
    });

    when('[t5] --what acceptance --thorough fails', () => {
      const result = useThen('skill executes', () => {
        const { tempDir, env } = setupFixture({
          packageJson: {
            name: 'test-repo',
            scripts: {
              'test:acceptance:locally':
                'jest --config jest.acceptance.config.js',
            },
          },
          jestConfigs: ['acceptance'],
          mockKeyrack: true,
          mockNpm: {
            exitCode: 1,
            stdout: '> test-repo@1.0.0 test:acceptance:locally',
            stderr: `FAIL src/checkout.acceptance.test.ts
  ● Checkout flow › should complete thorough payment

    Timeout: Payment gateway unreachable

Test Suites: 1 failed, 2 total
Tests:       1 failed, 9 passed, 10 total
Snapshots:   0 total
Time:        15.1 s`,
          },
        });
        return runGitRepoTest({
          tempDir,
          gitRepoTestArgs: [
            '--what',
            'acceptance',
            '--against',
            'local',
            '--env',
            'test',
            '--thorough',
          ],
          env: { ...env, THOROUGH: 'true' },
        });
      });

      then('exit code is 2', () => {
        expect(result.exitCode).toBe(2);
      });

      then('output shows failed', () => {
        expect(result.stderr).toContain('failed');
      });

      then('output matches snapshot', () => {
        expect(sanitizeOutput(result.stderr)).toMatchSnapshot();
      });
    });
  });

  // ######################################################################
  // journey 13: namespaced log paths
  // ######################################################################
  given('[case13] repo with unit tests', () => {
    when('[t0] --what unit --log always creates namespaced log', () => {
      const result = useThen('skill executes', () => {
        const { tempDir, env } = setupFixture({
          packageJson: {
            name: 'test-repo',
            scripts: {
              'test:unit': 'jest',
            },
          },
          jestConfigs: ['unit'],
          mockNpm: {
            exitCode: 0,
            stdout: '> test-repo@1.0.0 test:unit',
            stderr: `Test Suites: 1 passed, 1 total
Tests:       1 passed, 1 total
Time:        0.1 s`,
          },
        });
        return runGitRepoTest({
          tempDir,
          gitRepoTestArgs: ['--what', 'unit', '--log', 'always'],
          env,
        });
      });

      then('log path contains what=unit', () => {
        expect(result.stdout).toContain('what=unit');
      });

      then('output matches snapshot', () => {
        expect(sanitizeOutput(result.stdout)).toMatchSnapshot();
      });
    });
  });

  // ######################################################################
  // journey 14: no tests found without scope (changedSince)
  // ######################################################################
  given('[case14] repo with no changed test files', () => {
    when('[t0] --what unit with no tests found (no scope)', () => {
      const result = useThen('skill executes', () => {
        const { tempDir, env } = setupFixture({
          packageJson: {
            name: 'test-repo',
            scripts: {
              'test:unit': 'jest',
            },
          },
          jestConfigs: ['unit'],
          mockNpm: {
            exitCode: 0,
            stdout: 'No tests found, exit code 0',
            stderr: '',
          },
        });
        return runGitRepoTest({
          tempDir,
          gitRepoTestArgs: ['--what', 'unit'],
          env,
        });
      });

      then('exit code is 0 (success, not constraint)', () => {
        expect(result.exitCode).toBe(0);
      });

      then('output shows skipped status', () => {
        // the skip closes the run's open status tree in place
        expect(result.stdout).toContain('│  └─ 🌙 skipped');
      });

      then('output shows zero files message', () => {
        expect(result.stdout).toContain('files: 0');
      });

      then('output shows coconut tip', () => {
        expect(result.stdout).toContain('🥥 did you know?');
        expect(result.stdout).toContain('--scope and --thorough');
      });

      then('output matches snapshot', () => {
        expect(sanitizeOutput(result.stdout)).toMatchSnapshot();
      });
    });
  });

  // ######################################################################
  // journey 15: help output
  // ######################################################################
  given('[case15] user requests help', () => {
    when('[t0] --help is called', () => {
      const result = useThen('skill executes', () => {
        const { tempDir, env } = setupFixture({
          packageJson: {
            name: 'test-repo',
            scripts: {},
          },
        });
        return runGitRepoTest({
          tempDir,
          gitRepoTestArgs: ['--help'],
          env,
        });
      });

      then('exit code is 0', () => {
        expect(result.exitCode).toBe(0);
      });

      then('output shows usage info', () => {
        expect(result.stdout).toContain('--what');
      });

      then('output matches snapshot', () => {
        expect(sanitizeOutput(result.stdout)).toMatchSnapshot();
      });
    });
  });

  // ######################################################################
  // journey 16: invalid --what value
  // ######################################################################
  given('[case16] user provides invalid test type', () => {
    when('[t0] --what invalid is called', () => {
      const result = useThen('skill executes', () => {
        const { tempDir, env } = setupFixture({
          packageJson: {
            name: 'test-repo',
            scripts: {},
          },
        });
        return runGitRepoTest({
          tempDir,
          gitRepoTestArgs: ['--what', 'invalid'],
          env,
        });
      });

      then('exit code is 2 (constraint)', () => {
        expect(result.exitCode).toBe(2);
      });

      then('output shows error about invalid type', () => {
        expect(result.stderr).toMatch(/invalid|constraint|unsupported/i);
      });

      then('output matches snapshot', () => {
        expect(sanitizeOutput(result.stderr)).toMatchSnapshot();
      });
    });
  });

  // ######################################################################
  // journey 17: absent --what argument
  // ######################################################################
  given('[case17] user omits required --what', () => {
    when('[t0] no arguments provided', () => {
      const result = useThen('skill executes', () => {
        const { tempDir, env } = setupFixture({
          packageJson: {
            name: 'test-repo',
            scripts: {},
          },
        });
        return runGitRepoTest({
          tempDir,
          gitRepoTestArgs: [],
          env,
        });
      });

      then('exit code is 2 (constraint)', () => {
        expect(result.exitCode).toBe(2);
      });

      then('output shows error about absent --what', () => {
        expect(result.stderr).toMatch(/--what|required/i);
      });

      then('output matches snapshot', () => {
        expect(sanitizeOutput(result.stderr)).toMatchSnapshot();
      });
    });
  });

  // ######################################################################
  // journey 18: real npm call (no mocks)
  // ######################################################################
  // .note = runs in CI too: scope matches 0 files, so the skill stops at its
  //         preview before npm runs, and no npx install prompt can arise. it
  //         proves the scope failfast with no npm shim on PATH, not a real npm run
  given(
    '[case18] a real repo whose scope matches no files, no npm shim',
    () => {
      when('[t0] --what unit --scope with real npm call', () => {
        const result = useThen('skill executes', () => {
          const { tempDir, env } = setupFixture({
            packageJson: {
              name: 'real-test-repo',
              scripts: {
                'test:unit': 'echo "no tests" && exit 0',
              },
            },
            jestConfigs: ['unit'],
            // mockListTests returns empty array = scope matched 0 files
            // this triggers constraint error before npm runs (per original behavior)
            mockListTests: [],
            // no mockNpm - uses real npm (if it were to run)
          });
          return runGitRepoTest({
            tempDir,
            gitRepoTestArgs: ['--what', 'unit', '--scope', 'nonexistent'],
            env,
          });
        });

        then('scope verification ran (exit code reflects constraint)', () => {
          // scope 'nonexistent' matched 0 files, skill exits with constraint
          expect(result.exitCode).toBe(2);
        });

        then('output shows constraint error', () => {
          const output = result.stdout + result.stderr;
          expect(output).toMatch(/constraint|no tests matched/i);
        });

        then('output has treestruct shape', () => {
          // validate output follows treestruct format
          const output = result.stdout + result.stderr;
          expect(output).toMatch(/🐢|🐚|git\.repo\.test/);
          expect(output).toMatch(/├─|└─|--what/);
        });

        then('output shows scope info', () => {
          const output = result.stdout + result.stderr;
          // skill output should show the scope
          expect(output).toMatch(/scope.*nonexistent/i);
          // should show matched: 0 files
          expect(output).toMatch(/matched.*0/i);
        });

        then('output matches snapshot', () => {
          expect(
            sanitizeOutput(result.stdout || result.stderr),
          ).toMatchSnapshot();
        });
      });
    },
  );

  // ######################################################################
  // journey 19: real keyrack call (no mocks)
  // ######################################################################
  // .note = skip in CI: real npm/keyrack calls can hang due to npx install prompts
  given.skipIf(!!process.env.CI)(
    '[case19] real integration test with keyrack',
    () => {
      when('[t0] --what integration calls real keyrack', () => {
        const result = useThen('skill executes', () => {
          const { tempDir } = setupFixture({
            packageJson: {
              name: 'real-test-repo',
              scripts: {
                'test:integration': 'echo "integration test" && exit 0',
              },
            },
            jestConfigs: ['integration'],
            // no mockKeyrack - uses real keyrack
            // no mockNpm - uses real npm
          });
          return runGitRepoTest({
            tempDir,
            gitRepoTestArgs: ['--what', 'integration'],
            // real PATH with real rhx/keyrack. keyrack reads the host's manifest from HOME alone, so
            // this one spawn gets the host HOME the run saved (the config pinned HOME for every
            // other test); the case exists to run the real keyrack on a dev box
            env: {
              ...process.env,
              HOME: process.env.TEST_HOME_OF_HOST ?? process.env.HOME,
            },
          });
        });

        then('keyrack was called (output contains keyrack info)', () => {
          // real keyrack will either unlock or show an error
          expect(result.stdout + result.stderr).toMatch(
            /keyrack|unlock|ehmpath/i,
          );
        });

        then('output has treestruct shape', () => {
          // validate output follows treestruct format
          const output = result.stdout + result.stderr;
          expect(output).toMatch(/🐢|🐚|git\.repo\.test/);
          expect(output).toMatch(/├─|└─|--what/);
        });

        then('keyrack response has valid structure', () => {
          // validate keyrack output has expected fields
          const output = result.stdout + result.stderr;
          // keyrack output shows either unlocked or error
          expect(output).toMatch(/keyrack:|unlocked|failed|vault|ehmpath/i);
        });

        then('skill output has expected fields', () => {
          // validate skill output structure
          const output = result.stdout + result.stderr;
          // output should show keyrack info (success or failure)
          expect(output).toMatch(/keyrack|unlock|malfunction/i);
          // output should have status
          expect(output).toMatch(/status|passed|failed|error/i);
          // output should be integration type
          expect(output).toMatch(/--what\s+integration|integration/i);
        });

        then('output matches snapshot', () => {
          expect(
            sanitizeOutput(result.stdout || result.stderr),
          ).toMatchSnapshot();
        });
      });
    },
  );

  // ######################################################################
  // journey 20: flag combinations
  // ######################################################################
  given('[case20] flag combinations', () => {
    when('[t0] --what unit --scope --resnap combined', () => {
      const result = useThen('skill executes', () => {
        const { tempDir, env } = setupFixture({
          packageJson: {
            name: 'test-repo',
            scripts: {
              'test:unit': 'jest',
            },
          },
          jestConfigs: ['unit'],
          testFiles: {
            'src/user.unit.test.ts': `test('user works', () => expect(true).toBe(true));`,
          },
          mockListTests: ['src/user.unit.test.ts'],
          mockNpm: {
            exitCode: 0,
            stdout: '> test-repo@1.0.0 test:unit',
            stderr: `PASS src/user.unit.test.ts
Test Suites: 1 passed, 1 total
Tests:       2 passed, 2 total
Snapshots:   1 updated, 1 total
Time:        0.3 s`,
          },
        });
        return runGitRepoTest({
          tempDir,
          gitRepoTestArgs: ['--what', 'unit', '--scope', 'user', '--resnap'],
          env: { ...env, RESNAP: 'true' },
        });
      });

      then('exit code is 0', () => {
        expect(result.exitCode).toBe(0);
      });

      then('output shows passed', () => {
        expect(result.stdout).toContain('🎉 passed');
      });

      then('output matches snapshot', () => {
        expect(sanitizeOutput(result.stdout)).toMatchSnapshot();
      });
    });

    when('[t1] --what unit --scope --thorough combined', () => {
      const result = useThen('skill executes', () => {
        const { tempDir, env } = setupFixture({
          packageJson: {
            name: 'test-repo',
            scripts: {
              'test:unit': 'jest',
            },
          },
          jestConfigs: ['unit'],
          testFiles: {
            'src/user.unit.test.ts': `test('user works', () => expect(true).toBe(true));`,
          },
          mockListTests: ['src/user.unit.test.ts'],
          mockNpm: {
            exitCode: 0,
            stdout: '> test-repo@1.0.0 test:unit',
            stderr: `PASS src/user.unit.test.ts
Test Suites: 1 passed, 1 total
Tests:       5 passed, 5 total
Snapshots:   0 total
Time:        1.2 s`,
          },
        });
        return runGitRepoTest({
          tempDir,
          gitRepoTestArgs: ['--what', 'unit', '--scope', 'user', '--thorough'],
          env: { ...env, THOROUGH: 'true' },
        });
      });

      then('exit code is 0', () => {
        expect(result.exitCode).toBe(0);
      });

      then('output shows passed', () => {
        expect(result.stdout).toContain('🎉 passed');
      });

      then('output matches snapshot', () => {
        expect(sanitizeOutput(result.stdout)).toMatchSnapshot();
      });
    });

    when('[t2] --what unit --scope --resnap --thorough all combined', () => {
      const result = useThen('skill executes', () => {
        const { tempDir, env } = setupFixture({
          packageJson: {
            name: 'test-repo',
            scripts: {
              'test:unit': 'jest',
            },
          },
          jestConfigs: ['unit'],
          testFiles: {
            'src/user.unit.test.ts': `test('user works', () => expect(true).toBe(true));`,
          },
          mockListTests: ['src/user.unit.test.ts'],
          mockNpm: {
            exitCode: 0,
            stdout: '> test-repo@1.0.0 test:unit',
            stderr: `PASS src/user.unit.test.ts
Test Suites: 1 passed, 1 total
Tests:       10 passed, 10 total
Snapshots:   2 updated, 2 total
Time:        2.1 s`,
          },
        });
        return runGitRepoTest({
          tempDir,
          gitRepoTestArgs: [
            '--what',
            'unit',
            '--scope',
            'user',
            '--resnap',
            '--thorough',
          ],
          env: { ...env, RESNAP: 'true', THOROUGH: 'true' },
        });
      });

      then('exit code is 0', () => {
        expect(result.exitCode).toBe(0);
      });

      then('output shows passed', () => {
        expect(result.stdout).toContain('🎉 passed');
      });

      then('output matches snapshot', () => {
        expect(sanitizeOutput(result.stdout)).toMatchSnapshot();
      });
    });

    when('[t3] --what integration --scope --thorough combined', () => {
      const result = useThen('skill executes', () => {
        const { tempDir, env } = setupFixture({
          packageJson: {
            name: 'test-repo',
            scripts: {
              'test:integration': 'jest --config jest.integration.config.js',
            },
          },
          jestConfigs: ['integration'],
          testFiles: {
            'src/api.integration.test.ts': `test('api works', () => expect(true).toBe(true));`,
          },
          mockKeyrack: true,
          mockListTests: ['src/api.integration.test.ts'],
          mockNpm: {
            exitCode: 0,
            stdout: '> test-repo@1.0.0 test:integration',
            stderr: `PASS src/api.integration.test.ts
Test Suites: 1 passed, 1 total
Tests:       8 passed, 8 total
Snapshots:   0 total
Time:        3.5 s`,
          },
        });
        return runGitRepoTest({
          tempDir,
          gitRepoTestArgs: [
            '--what',
            'integration',
            '--scope',
            'api',
            '--thorough',
          ],
          env: { ...env, THOROUGH: 'true' },
        });
      });

      then('exit code is 0', () => {
        expect(result.exitCode).toBe(0);
      });

      then('output shows keyrack unlock', () => {
        expect(result.stdout).toContain('keyrack:');
      });

      then('output shows passed', () => {
        expect(result.stdout).toContain('🎉 passed');
      });

      then('output matches snapshot', () => {
        expect(sanitizeOutput(result.stdout)).toMatchSnapshot();
      });
    });

    when('[t4] --what unit --log always --scope combined', () => {
      const result = useThen('skill executes', () => {
        const { tempDir, env } = setupFixture({
          packageJson: {
            name: 'test-repo',
            scripts: {
              'test:unit': 'jest',
            },
          },
          jestConfigs: ['unit'],
          testFiles: {
            'src/user.unit.test.ts': `test('user works', () => expect(true).toBe(true));`,
          },
          mockListTests: ['src/user.unit.test.ts'],
          mockNpm: {
            exitCode: 0,
            stdout: '> test-repo@1.0.0 test:unit',
            stderr: `PASS src/user.unit.test.ts
Test Suites: 1 passed, 1 total
Tests:       3 passed, 3 total
Snapshots:   0 total
Time:        0.5 s`,
          },
        });
        return runGitRepoTest({
          tempDir,
          gitRepoTestArgs: [
            '--what',
            'unit',
            '--log',
            'always',
            '--scope',
            'user',
          ],
          env,
        });
      });

      then('exit code is 0', () => {
        expect(result.exitCode).toBe(0);
      });

      then('log path contains what=unit', () => {
        expect(result.stdout).toContain('what=unit');
      });

      then('output matches snapshot', () => {
        expect(sanitizeOutput(result.stdout)).toMatchSnapshot();
      });
    });
  });

  // ######################################################################
  // journey 21: edge cases
  // ######################################################################
  given('[case21] edge cases', () => {
    when('[t0] --scope with empty string (ignored)', () => {
      const result = useThen('skill executes', () => {
        const { tempDir, env } = setupFixture({
          packageJson: {
            name: 'test-repo',
            scripts: {
              'test:unit': 'jest',
            },
          },
          jestConfigs: ['unit'],
          mockNpm: {
            exitCode: 0,
            stdout: '> test-repo@1.0.0 test:unit',
            stderr: `Test Suites: 0 total
Tests:       0 total
Time:        0.1 s`,
          },
        });
        return runGitRepoTest({
          tempDir,
          gitRepoTestArgs: ['--what', 'unit', '--scope', ''],
          env,
        });
      });

      then('exit code is 0 (empty scope treated as no filter)', () => {
        expect(result.exitCode).toBe(0);
      });

      then('output matches snapshot', () => {
        expect(sanitizeOutput(result.stdout)).toMatchSnapshot();
      });
    });

    when('[t1] --scope with special characters', () => {
      const result = useThen('skill executes', () => {
        const { tempDir, env } = setupFixture({
          packageJson: {
            name: 'test-repo',
            scripts: {
              'test:unit': 'jest',
            },
          },
          jestConfigs: ['unit'],
          mockListTests: [], // no files match special pattern
          mockNpm: {
            exitCode: 1,
            stdout: '',
            stderr: 'No tests found',
          },
        });
        return runGitRepoTest({
          tempDir,
          gitRepoTestArgs: ['--what', 'unit', '--scope', 'path(src/*)'],
          env,
        });
      });

      then('exit code is 2 (no tests found)', () => {
        expect(result.exitCode).toBe(2);
      });

      then('output matches snapshot', () => {
        expect(
          sanitizeOutput(result.stdout || result.stderr),
        ).toMatchSnapshot();
      });
    });
  });

  // ######################################################################
  // journey 21b: --listTests failure must failfast
  // ######################################################################
  // .note = verifies zero failhide when jest --listTests fails
  given('[case21b] --listTests failure', () => {
    when('[t0] jest --listTests fails', () => {
      const result = useThen('skill executes', () => {
        const { tempDir, env } = setupFixture({
          packageJson: {
            name: 'test-repo',
            scripts: {
              'test:unit': 'jest',
            },
          },
          jestConfigs: ['unit'],
          testFiles: {
            'src/user.unit.test.ts': `test('user works', () => expect(true).toBe(true));`,
          },
          mockListTests: 'fail', // simulate jest --listTests failure
          mockNpm: {
            exitCode: 0,
            stdout: '> test-repo@1.0.0 test:unit',
            stderr: 'PASS src/user.unit.test.ts',
          },
        });
        return runGitRepoTest({
          tempDir,
          gitRepoTestArgs: ['--what', 'unit', '--scope', 'user'],
          env,
        });
      });

      then('exit code is 1 (malfunction)', () => {
        // --scope requires jest --listTests to verify scope matches files
        // when jest --listTests fails, skill must fail fast with malfunction
        expect(result.exitCode).toBe(1);
      });

      then('output shows malfunction status', () => {
        const output = result.stdout + result.stderr;
        expect(output).toContain('malfunction');
      });

      then('output explains the error clearly', () => {
        const output = result.stdout + result.stderr;
        expect(output).toMatch(/cannot verify scope|jest --listTests failed/i);
      });

      then('output provides a hint', () => {
        const output = result.stdout + result.stderr;
        expect(output).toMatch(/hint:/i);
      });

      then('output matches snapshot', () => {
        expect(
          sanitizeOutput(result.stdout || result.stderr),
        ).toMatchSnapshot();
      });
    });
  });

  // ######################################################################
  // journey 22: additional flag combinations for exhaustive coverage
  // ######################################################################
  given('[case22] additional flag combinations', () => {
    when('[t0] --what all --thorough combined', () => {
      const result = useThen('skill executes', () => {
        const tempDir = genTempDir({ slug: 'git-repo-test', git: true });

        fs.writeFileSync(
          path.join(tempDir, 'package.json'),
          JSON.stringify(
            {
              name: 'test-repo',
              scripts: {
                'test:lint': 'eslint .',
                'test:unit': 'jest --config=jest.unit.config.js',
                'test:integration': 'jest --config=jest.integration.config.js',
                'test:acceptance:locally':
                  'jest --config=jest.acceptance.config.js',
              },
            },
            null,
            2,
          ),
        );

        for (const configType of ['unit', 'integration', 'acceptance']) {
          fs.writeFileSync(
            path.join(tempDir, `jest.${configType}.config.ts`),
            `module.exports = { testMatch: ['**/*.${configType}.test.ts'] };`,
          );
        }

        const realRhxPath = spawnSync('which', ['rhx'], {
          encoding: 'utf-8',
        }).stdout.trim();

        const fakeBinDir = path.join(tempDir, '.fakebin');
        fs.mkdirSync(fakeBinDir, { recursive: true });

        fs.writeFileSync(
          path.join(fakeBinDir, 'npm'),
          `#!/bin/bash
if [[ "$*" == *"test:lint"* ]]; then
  echo "lint passed" >&2
  exit 0
elif [[ "$*" == *"test:unit"* ]]; then
  echo "Test Suites: 5 passed, 5 total
Tests: 25 passed, 25 total
Time: 2.5 s" >&2
  exit 0
elif [[ "$*" == *"test:integration"* ]]; then
  echo "Test Suites: 3 passed, 3 total
Tests: 12 passed, 12 total
Time: 5.0 s" >&2
  exit 0
elif [[ "$*" == *"test:acceptance:locally"* ]]; then
  echo "Test Suites: 2 passed, 2 total
Tests: 8 passed, 8 total
Time: 8.0 s" >&2
  exit 0
fi
exit 1
`,
        );
        fs.chmodSync(path.join(fakeBinDir, 'npm'), '755');
        // mock pnpm too (npm shell function may delegate to pnpm)
        fs.copyFileSync(
          path.join(fakeBinDir, 'npm'),
          path.join(fakeBinDir, 'pnpm'),
        );
        fs.chmodSync(path.join(fakeBinDir, 'pnpm'), '755');

        fs.writeFileSync(
          path.join(fakeBinDir, 'rhx'),
          `#!/bin/bash
if [[ "$1" == "keyrack" && "$2" == "unlock" ]]; then
  echo "unlocked ehmpath/test"
  exit 0
fi
exec "${realRhxPath}" "$@"
`,
        );
        fs.chmodSync(path.join(fakeBinDir, 'rhx'), '755');

        const env = {
          ...process.env,
          PATH: `${fakeBinDir}:${process.env.PATH}`,
          THOROUGH: 'true',
        };

        return runGitRepoTest({
          tempDir,
          gitRepoTestArgs: [
            '--what',
            'all',
            '--against',
            'local',
            '--env',
            'test',
            '--thorough',
          ],
          env,
        });
      });

      then('exit code is 0', () => {
        expect(result.exitCode).toBe(0);
      });

      then('output shows all test types completed', () => {
        expect(result.stdout).toContain('--what lint');
        expect(result.stdout).toContain('--what unit');
        expect(result.stdout).toContain('--what integration');
        expect(result.stdout).toContain('--what acceptance');
      });

      then('output matches snapshot', () => {
        expect(sanitizeOutput(result.stdout)).toMatchSnapshot();
      });
    });

    when('[t1] --what all --resnap combined', () => {
      const result = useThen('skill executes', () => {
        const tempDir = genTempDir({ slug: 'git-repo-test', git: true });

        fs.writeFileSync(
          path.join(tempDir, 'package.json'),
          JSON.stringify(
            {
              name: 'test-repo',
              scripts: {
                'test:lint': 'eslint .',
                'test:unit': 'jest --config=jest.unit.config.js',
                'test:integration': 'jest --config=jest.integration.config.js',
                'test:acceptance:locally':
                  'jest --config=jest.acceptance.config.js',
              },
            },
            null,
            2,
          ),
        );

        for (const configType of ['unit', 'integration', 'acceptance']) {
          fs.writeFileSync(
            path.join(tempDir, `jest.${configType}.config.ts`),
            `module.exports = { testMatch: ['**/*.${configType}.test.ts'] };`,
          );
        }

        const realRhxPath = spawnSync('which', ['rhx'], {
          encoding: 'utf-8',
        }).stdout.trim();

        const fakeBinDir = path.join(tempDir, '.fakebin');
        fs.mkdirSync(fakeBinDir, { recursive: true });

        fs.writeFileSync(
          path.join(fakeBinDir, 'npm'),
          `#!/bin/bash
if [[ "$*" == *"test:lint"* ]]; then
  echo "lint passed" >&2
  exit 0
elif [[ "$*" == *"test:unit"* ]]; then
  echo "Test Suites: 3 passed, 3 total
Tests: 15 passed, 15 total
Snapshots: 5 updated, 5 total
Time: 1.8 s" >&2
  exit 0
elif [[ "$*" == *"test:integration"* ]]; then
  echo "Test Suites: 2 passed, 2 total
Tests: 10 passed, 10 total
Snapshots: 3 updated, 3 total
Time: 4.0 s" >&2
  exit 0
elif [[ "$*" == *"test:acceptance:locally"* ]]; then
  echo "Test Suites: 1 passed, 1 total
Tests: 5 passed, 5 total
Snapshots: 2 updated, 2 total
Time: 6.0 s" >&2
  exit 0
fi
exit 1
`,
        );
        fs.chmodSync(path.join(fakeBinDir, 'npm'), '755');
        // mock pnpm too (npm shell function may delegate to pnpm)
        fs.copyFileSync(
          path.join(fakeBinDir, 'npm'),
          path.join(fakeBinDir, 'pnpm'),
        );
        fs.chmodSync(path.join(fakeBinDir, 'pnpm'), '755');

        fs.writeFileSync(
          path.join(fakeBinDir, 'rhx'),
          `#!/bin/bash
if [[ "$1" == "keyrack" && "$2" == "unlock" ]]; then
  echo "unlocked ehmpath/test"
  exit 0
fi
exec "${realRhxPath}" "$@"
`,
        );
        fs.chmodSync(path.join(fakeBinDir, 'rhx'), '755');

        const env = {
          ...process.env,
          PATH: `${fakeBinDir}:${process.env.PATH}`,
          RESNAP: 'true',
        };

        return runGitRepoTest({
          tempDir,
          gitRepoTestArgs: [
            '--what',
            'all',
            '--against',
            'local',
            '--env',
            'test',
            '--resnap',
          ],
          env,
        });
      });

      then('exit code is 0', () => {
        expect(result.exitCode).toBe(0);
      });

      then('output shows all test types completed', () => {
        expect(result.stdout).toContain('--what lint');
        expect(result.stdout).toContain('--what unit');
        expect(result.stdout).toContain('--what integration');
        expect(result.stdout).toContain('--what acceptance');
      });

      then('output matches snapshot', () => {
        expect(sanitizeOutput(result.stdout)).toMatchSnapshot();
      });
    });

    when('[t2] --what integration --scope --resnap --thorough combined', () => {
      const result = useThen('skill executes', () => {
        const { tempDir, env } = setupFixture({
          packageJson: {
            name: 'test-repo',
            scripts: {
              'test:integration': 'jest --config jest.integration.config.js',
            },
          },
          jestConfigs: ['integration'],
          testFiles: {
            'src/api.integration.test.ts': `test('api works', () => expect(true).toBe(true));`,
          },
          mockKeyrack: true,
          mockListTests: ['src/api.integration.test.ts'],
          mockNpm: {
            exitCode: 0,
            stdout: '> test-repo@1.0.0 test:integration',
            stderr: `PASS src/api.integration.test.ts
Test Suites: 1 passed, 1 total
Tests:       12 passed, 12 total
Snapshots:   4 updated, 4 total
Time:        5.2 s`,
          },
        });
        return runGitRepoTest({
          tempDir,
          gitRepoTestArgs: [
            '--what',
            'integration',
            '--scope',
            'api',
            '--resnap',
            '--thorough',
          ],
          env: { ...env, RESNAP: 'true', THOROUGH: 'true' },
        });
      });

      then('exit code is 0', () => {
        expect(result.exitCode).toBe(0);
      });

      then('output shows keyrack unlock', () => {
        expect(result.stdout).toContain('keyrack:');
      });

      then('output shows passed', () => {
        expect(result.stdout).toContain('🎉 passed');
      });

      then('output matches snapshot', () => {
        expect(sanitizeOutput(result.stdout)).toMatchSnapshot();
      });
    });

    when('[t3] --what acceptance --scope --resnap --thorough combined', () => {
      const result = useThen('skill executes', () => {
        const { tempDir, env } = setupFixture({
          packageJson: {
            name: 'test-repo',
            scripts: {
              'test:acceptance:locally':
                'jest --config jest.acceptance.config.js',
            },
          },
          jestConfigs: ['acceptance'],
          testFiles: {
            'src/checkout.acceptance.test.ts': `test('checkout works', () => expect(true).toBe(true));`,
          },
          mockKeyrack: true,
          mockListTests: ['src/checkout.acceptance.test.ts'],
          mockNpm: {
            exitCode: 0,
            stdout: '> test-repo@1.0.0 test:acceptance:locally',
            stderr: `PASS src/checkout.acceptance.test.ts
Test Suites: 1 passed, 1 total
Tests:       8 passed, 8 total
Snapshots:   3 updated, 3 total
Time:        10.5 s`,
          },
        });
        return runGitRepoTest({
          tempDir,
          gitRepoTestArgs: [
            '--what',
            'acceptance',
            '--against',
            'local',
            '--env',
            'test',
            '--scope',
            'checkout',
            '--resnap',
            '--thorough',
          ],
          env: { ...env, RESNAP: 'true', THOROUGH: 'true' },
        });
      });

      then('exit code is 0', () => {
        expect(result.exitCode).toBe(0);
      });

      then('output shows keyrack unlock', () => {
        expect(result.stdout).toContain('keyrack:');
      });

      then('output shows passed', () => {
        expect(result.stdout).toContain('🎉 passed');
      });

      then('output matches snapshot', () => {
        expect(sanitizeOutput(result.stdout)).toMatchSnapshot();
      });
    });

    when('[t4] --what unit --log always --resnap combined', () => {
      const result = useThen('skill executes', () => {
        const { tempDir, env } = setupFixture({
          packageJson: {
            name: 'test-repo',
            scripts: {
              'test:unit': 'jest',
            },
          },
          jestConfigs: ['unit'],
          testFiles: {
            'src/user.unit.test.ts': `test('user works', () => expect(true).toBe(true));`,
          },
          mockNpm: {
            exitCode: 0,
            stdout: '> test-repo@1.0.0 test:unit',
            stderr: `PASS src/user.unit.test.ts
Test Suites: 1 passed, 1 total
Tests:       4 passed, 4 total
Snapshots:   2 updated, 2 total
Time:        0.6 s`,
          },
        });
        return runGitRepoTest({
          tempDir,
          gitRepoTestArgs: ['--what', 'unit', '--log', 'always', '--resnap'],
          env: { ...env, RESNAP: 'true' },
        });
      });

      then('exit code is 0', () => {
        expect(result.exitCode).toBe(0);
      });

      then('log path contains what=unit', () => {
        expect(result.stdout).toContain('what=unit');
      });

      then('output shows passed', () => {
        expect(result.stdout).toContain('🎉 passed');
      });

      then('output matches snapshot', () => {
        expect(sanitizeOutput(result.stdout)).toMatchSnapshot();
      });
    });
  });
});
