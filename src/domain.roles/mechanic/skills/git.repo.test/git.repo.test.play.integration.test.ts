import { spawnSync } from 'child_process';
import * as fs from 'fs';
import { ConstraintError, MalfunctionError } from 'helpful-errors';
import * as path from 'path';
import { genTempDir, given, then, useThen, when } from 'test-fns';

import { maskSpinnerTicks } from '@src/.test/maskSpinnerTicks';
import { setGroveIsolation } from '@src/.test/setGroveIsolation';

// isolate the grove: a private slot pool, so runs never queue on the box's pool
setGroveIsolation();

/**
 * .what = journey tests for git.repo.test skill
 * .why  = verifies all test types, flags, and edge cases work correctly
 * .mock = PATH shims for `npm`/`pnpm` (canned stdout, stderr, exit), `rhx` (keyrack
 *         unlock pass or fail), and `jest --listTests` (a fixed file list), written
 *         into a `.fakebin` dir by setupFixture and by [case11], [case19], and [case22]
 * .why  = these journeys pin the skill's own render and exit for exact jest and
 *         keyrack outputs (a red suite of N tests, a locked key, a scope that matches
 *         K files); a real jest run cannot be made to print one exact frame on
 *         demand, and a real keyrack lock state cannot be summoned per case
 * .real = git.repo.test.integration.test.ts runs real npm over real package.json
 *         commands; git.repo.test.scope.integration.test.ts runs real jest through
 *         symlinked node_modules; git.repo.test.bound.integration.test.ts runs the
 *         real fuse; git.repo.test.grove.integration.test.ts runs real flock slots
 */
describe('git.repo.test', () => {
  const skillPath = path.join(__dirname, 'git.repo.test.sh');

  /**
   * .what = the skill args, with `--mode apply` added where the caller named no mode
   * .why = journeys exercise apply, while plan is the skill default
   * .note = the mode lands before `--`, so it reaches the skill, not jest
   */
  const asSkillArgs = (input: { gitRepoTestArgs: string[] }): string[] => {
    const dashDashIndex = input.gitRepoTestArgs.indexOf('--');
    const skillSide =
      dashDashIndex >= 0
        ? input.gitRepoTestArgs.slice(0, dashDashIndex)
        : input.gitRepoTestArgs;
    const jestSide =
      dashDashIndex >= 0 ? input.gitRepoTestArgs.slice(dashDashIndex) : [];
    const hasMode = skillSide.some(
      (arg) => arg === '--mode' || arg.startsWith('--mode='),
    );
    if (hasMode) return input.gitRepoTestArgs;
    return [...skillSide, '--mode', 'apply', ...jestSide];
  };

  /**
   * .what = the exit code of a finished skill run; fail loud if it never exited
   * .why = a spawn failure or a timeout must never read as exit 1 (malfunction)
   */
  const asExitCode = (input: {
    result: ReturnType<typeof spawnSync>;
  }): number => {
    if (input.result.status !== null) return input.result.status;
    throw new MalfunctionError('skill run did not exit', {
      signal: input.result.signal,
      error: input.result.error?.message,
      hint: 'a signal is the 60s timeout or a hang; an error is a spawn failure',
    });
  };

  /**
   * .what = run git.repo.test skill in a temp directory
   * .why = each journey drives the real skill against its own fixture repo
   */
  const runGitRepoTest = (input: {
    tempDir: string;
    gitRepoTestArgs: string[];
    env?: NodeJS.ProcessEnv;
  }): { stdout: string; stderr: string; exitCode: number } => {
    const skillArgs = asSkillArgs({ gitRepoTestArgs: input.gitRepoTestArgs });
    const result = spawnSync('bash', [skillPath, ...skillArgs], {
      cwd: input.tempDir,
      encoding: 'utf-8',
      stdio: ['pipe', 'pipe', 'pipe'],
      env: input.env ?? process.env,
      timeout: 60_000, // 60s timeout to prevent indefinite hangs
    });
    const exitCode = asExitCode({ result });
    return { stdout: result.stdout, stderr: result.stderr, exitCode };
  };

  /**
   * .what = the absolute path of the real rhx; fail loud if absent
   * .why = the fake rhx forwards non-keyrack calls to it, and must never exec ""
   */
  const getOneRealRhxPath = (): string => {
    const result = spawnSync('which', ['rhx'], { encoding: 'utf-8' });
    const rhxPath = result.status === 0 ? result.stdout.trim() : '';
    if (rhxPath) return rhxPath;
    throw new ConstraintError('rhx not found on PATH', {
      status: result.status,
      error: result.error?.message,
      hint: 'install rhachet, or drop mockKeyrack from the fixture',
    });
  };

  /**
   * .what = write an executable file
   * .why = each fake binary takes the same write + chmod
   */
  const setExecutable = (input: { path: string; content: string }): void => {
    fs.mkdirSync(path.dirname(input.path), { recursive: true });
    fs.writeFileSync(input.path, input.content);
    fs.chmodSync(input.path, '755');
  };

  /**
   * .what = a fake rhx whose keyrack unlock succeeds or fails
   * .why = keyrack journeys stay hermetic; all other rhx calls reach the real one
   * .mock = keyrack unlock. the CI runner holds no ehmpath keyrack host, and a real unlock
   *         would decide each journey by the host's credentials, not by the skill under test
   * .real = the dogfood run: this repo runs its suites via `rhx git.repo.test`, which unlocks the real keyrack; a CI case is #1191
   * .note = the real path is read from a file, so no path text becomes shell syntax
   */
  const setFakeRhx = (input: {
    fakeBinDir: string;
    keyrack: 'unlock' | 'locked';
  }): void => {
    fs.mkdirSync(input.fakeBinDir, { recursive: true });
    fs.writeFileSync(
      path.join(input.fakeBinDir, 'rhx.real'),
      getOneRealRhxPath(),
    );
    const unlock =
      input.keyrack === 'unlock'
        ? 'echo "unlocked ehmpath/test"\n  exit 0'
        : 'echo "keyrack unlock failed: vault locked" >&2\n  exit 1';
    setExecutable({
      path: path.join(input.fakeBinDir, 'rhx'),
      content: `#!/bin/bash
if [[ "$1" == "keyrack" && "$2" == "unlock" ]]; then
  ${unlock}
fi
if [[ "$1" == "keyrack" && "$2" == "source" ]]; then
  # emit no-op env vars (skill expects eval-able output)
  echo "# mock keyrack source"
  exit 0
fi
# forward all else to the real rhx, by absolute path (no recursion)
exec "$(cat "$(dirname "$0")/rhx.real")" "$@"
`,
    });
  };

  /**
   * .what = a fake npm and pnpm that print fixed output and exit with a fixed code
   * .why = journeys control the suite result; both names, since a shell alias may dispatch either
   * .note = the output is read from files, so no fixture text becomes shell syntax
   */
  const setFakeNpm = (input: {
    fakeBinDir: string;
    exitCode: number;
    stdout: string;
    stderr: string;
  }): void => {
    fs.mkdirSync(input.fakeBinDir, { recursive: true });
    fs.writeFileSync(path.join(input.fakeBinDir, 'npm.stdout'), input.stdout);
    fs.writeFileSync(path.join(input.fakeBinDir, 'npm.stderr'), input.stderr);
    const content = `#!/bin/bash
cat "$(dirname "$0")/npm.stdout"; echo
cat "$(dirname "$0")/npm.stderr" >&2; echo >&2
exit ${input.exitCode}
`;
    setExecutable({ path: path.join(input.fakeBinDir, 'npm'), content });
    setExecutable({ path: path.join(input.fakeBinDir, 'pnpm'), content });
  };

  /**
   * .what = a fake node_modules/.bin/jest that answers --listTests
   * .why = the scope check calls that path directly; journeys control its match
   */
  const setFakeJestListTests = (input: {
    tempDir: string;
    listTests: string[] | 'fail';
  }): void => {
    const jestBinDir = path.join(input.tempDir, 'node_modules', '.bin');
    fs.mkdirSync(jestBinDir, { recursive: true });
    const answer =
      input.listTests === 'fail'
        ? 'echo "jest --listTests failed" >&2\n  exit 1'
        : 'cat "$(dirname "$0")/jest.listTests"\n  exit 0';
    if (input.listTests !== 'fail')
      fs.writeFileSync(
        path.join(jestBinDir, 'jest.listTests'),
        `${input.listTests.join('\n')}\n`,
      );
    setExecutable({
      path: path.join(jestBinDir, 'jest'),
      content: `#!/bin/bash
if [[ "$*" == *"--listTests"* ]]; then
  ${answer}
fi
# any other jest call is unexpected here; fail loud so the test notices
exit 1
`,
    });
  };

  /**
   * .what = create a fixture repo with test infrastructure
   * .why = each journey runs hermetic, apart from the host's keyrack, npm, and jest
   */
  const setupFixture = (config: {
    packageJson: object;
    jestConfig?: string;
    jestConfigs?: Array<'unit' | 'integration' | 'acceptance'>;
    testFiles?: Record<string, string>;
    mockKeyrack?: 'unlock' | 'locked';
    mockNpm?: { exitCode: number; stdout?: string; stderr?: string };
    /** mock npx jest --listTests response (files to return, or 'fail' to simulate failure) */
    mockListTests?: string[] | 'fail';
  }): { tempDir: string; env: NodeJS.ProcessEnv } => {
    const tempDir = genTempDir({ slug: 'git-repo-test', git: true });
    const fakeBinDir = path.join(tempDir, '.fakebin');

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

    // fake rhx, with a keyrack unlock that succeeds or fails
    if (config.mockKeyrack)
      setFakeRhx({ fakeBinDir, keyrack: config.mockKeyrack });

    // fake npm and pnpm, with a fixed result
    if (config.mockNpm)
      setFakeNpm({
        fakeBinDir,
        exitCode: config.mockNpm.exitCode,
        stdout: config.mockNpm.stdout ?? '',
        stderr: config.mockNpm.stderr ?? '',
      });

    // fake jest --listTests, for the scope check
    if (config.mockListTests !== undefined)
      setFakeJestListTests({ tempDir, listTests: config.mockListTests });

    // put the fake binaries first on PATH, when any were written
    const hasFakeBin = fs.existsSync(fakeBinDir);
    const env = hasFakeBin
      ? { ...process.env, PATH: `${fakeBinDir}:${process.env.PATH}` }
      : { ...process.env };

    return { tempDir, env };
  };

  /**
   * .what = sanitize output for stable snapshots
   * .why = pins snapshots to behavior, apart from host time, paths, and speed
   */
  const sanitizeOutput = (input: { output: string }): string => {
    return (
      maskSpinnerTicks(input.output)
        // sanitize timestamps: 2026-04-08T14-23-01Z -> TIMESTAMP
        .replace(/\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}Z/g, 'TIMESTAMP')
        // sanitize temp paths; the grove's fixed fallback pool dir is a documented path, kept as is
        .replace(/\/tmp\/(?!rhachet\/git\.repo\.test\b)[^/\s]+/g, '/tmp/TEMP')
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
        // collapse a run of spinner ticks to one; the count tracks host speed, not behavior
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
        expect(result.exitCode).toBe(0);
        expect(sanitizeOutput({ output: result.stdout })).toMatchSnapshot();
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
        expect(result.stdout).toContain('✋ failed');
      });

      then('output shows tip', () => {
        expect(result.stderr).toContain('tip:');
        expect(result.stdout).toContain('tip:');
      });

      then('output matches snapshot', () => {
        expect(result.exitCode).not.toBe(0);
        expect(result.stderr).not.toEqual('');
        expect(sanitizeOutput({ output: result.stderr })).toMatchSnapshot();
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
        expect(result.exitCode).toBe(0);
        expect(sanitizeOutput({ output: result.stdout })).toMatchSnapshot();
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
        expect(result.exitCode).toBe(0);
        expect(sanitizeOutput({ output: result.stdout })).toMatchSnapshot();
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
        expect(result.stdout).toContain('failed');
      });

      then('output matches snapshot', () => {
        expect(result.exitCode).not.toBe(0);
        expect(result.stderr).not.toEqual('');
        expect(sanitizeOutput({ output: result.stderr })).toMatchSnapshot();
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
          mockKeyrack: 'unlock',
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
        expect(result.exitCode).toBe(0);
        expect(sanitizeOutput({ output: result.stdout })).toMatchSnapshot();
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
          mockKeyrack: 'unlock',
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
        expect(result.stdout).toContain('failed');
      });

      then('output matches snapshot', () => {
        expect(result.exitCode).not.toBe(0);
        expect(result.stderr).not.toEqual('');
        expect(sanitizeOutput({ output: result.stderr })).toMatchSnapshot();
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
          mockKeyrack: 'unlock',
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
        expect(result.exitCode).toBe(0);
        expect(sanitizeOutput({ output: result.stdout })).toMatchSnapshot();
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
          mockKeyrack: 'unlock',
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
        expect(result.stdout).toContain('failed');
      });

      then('output matches snapshot', () => {
        expect(result.exitCode).not.toBe(0);
        expect(result.stderr).not.toEqual('');
        expect(sanitizeOutput({ output: result.stderr })).toMatchSnapshot();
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
          mockKeyrack: 'unlock',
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
        expect(result.exitCode).toBe(0);
        expect(sanitizeOutput({ output: result.stdout })).toMatchSnapshot();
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
          mockKeyrack: 'unlock',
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
        expect(result.stdout).toContain('failed');
      });

      then('output matches snapshot', () => {
        expect(result.exitCode).not.toBe(0);
        expect(result.stderr).not.toEqual('');
        expect(sanitizeOutput({ output: result.stderr })).toMatchSnapshot();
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
          mockKeyrack: 'locked',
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
        expect(result.stdout).toMatch(/keyrack|unlock|failed|vault/i);
      });

      then('output matches snapshot', () => {
        expect(result.exitCode).not.toBe(0);
        expect(result.stderr).not.toEqual('');
        expect(sanitizeOutput({ output: result.stderr })).toMatchSnapshot();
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
        expect(result.stdout).toContain('constraint');
      });

      then('output matches snapshot', () => {
        expect(result.exitCode).not.toBe(0);
        expect(result.stderr).not.toEqual('');
        expect(sanitizeOutput({ output: result.stderr })).toMatchSnapshot();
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
        expect(result.stdout).toContain('constraint');
      });

      then('output shows hint about test command', () => {
        expect(result.stderr).toContain('test:unit');
        expect(result.stdout).toContain('test:unit');
      });

      then('output matches snapshot', () => {
        expect(result.exitCode).not.toBe(0);
        expect(result.stderr).not.toEqual('');
        expect(sanitizeOutput({ output: result.stderr })).toMatchSnapshot();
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
        expect(result.exitCode).toBe(0);
        expect(sanitizeOutput({ output: result.stdout })).toMatchSnapshot();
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
        expect(result.exitCode).toBe(0);
        expect(sanitizeOutput({ output: result.stdout })).toMatchSnapshot();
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
        expect(result.stdout).toContain('failed');
      });

      then('output matches snapshot', () => {
        expect(result.exitCode).not.toBe(0);
        expect(result.stderr).not.toEqual('');
        expect(sanitizeOutput({ output: result.stderr })).toMatchSnapshot();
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
          mockKeyrack: 'unlock',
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
        expect(result.exitCode).toBe(0);
        expect(sanitizeOutput({ output: result.stdout })).toMatchSnapshot();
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
          mockKeyrack: 'unlock',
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
        expect(result.stdout).toContain('failed');
      });

      then('output matches snapshot', () => {
        expect(result.exitCode).not.toBe(0);
        expect(result.stderr).not.toEqual('');
        expect(sanitizeOutput({ output: result.stderr })).toMatchSnapshot();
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
          mockKeyrack: 'locked',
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
        expect(result.stdout).toMatch(/keyrack|unlock|failed|vault/i);
      });

      then('output matches snapshot', () => {
        expect(result.exitCode).not.toBe(0);
        expect(result.stderr).not.toEqual('');
        expect(sanitizeOutput({ output: result.stderr })).toMatchSnapshot();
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
          mockKeyrack: 'unlock',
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
        expect(result.exitCode).toBe(0);
        expect(sanitizeOutput({ output: result.stdout })).toMatchSnapshot();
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
        expect(result.exitCode).toBe(0);
        expect(sanitizeOutput({ output: result.stdout })).toMatchSnapshot();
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
        expect(result.stdout).toContain('--what lint');
        // and it should show failed (emoji varies: ✋)
        expect(result.stderr).toMatch(/failed/);
        expect(result.stdout).toMatch(/failed/);
      });

      then('output does not show unit or other types', () => {
        // fail-fast: should not run subsequent types
        expect(result.stderr).not.toContain('--what unit');
        expect(result.stderr).not.toContain('--what integration');
      });

      then('output matches snapshot', () => {
        expect(result.exitCode).not.toBe(0);
        expect(result.stderr).not.toEqual('');
        expect(sanitizeOutput({ output: result.stderr })).toMatchSnapshot();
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
        expect(result.stdout).toContain('--what unit');
        expect(result.stderr).toMatch(/failed/);
        expect(result.stdout).toMatch(/failed/);
      });

      then('output does not show integration or acceptance', () => {
        expect(result.stderr).not.toContain('--what integration');
        expect(result.stderr).not.toContain('--what acceptance');
      });

      then('output matches snapshot', () => {
        expect(result.exitCode).not.toBe(0);
        expect(result.stderr).not.toEqual('');
        expect(sanitizeOutput({ output: result.stderr })).toMatchSnapshot();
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
        expect(result.stdout).toContain('--what integration');
        expect(result.stderr).toMatch(/failed/);
        expect(result.stdout).toMatch(/failed/);
      });

      then('output does not show acceptance', () => {
        expect(result.stderr).not.toContain('--what acceptance');
      });

      then('output matches snapshot', () => {
        expect(result.exitCode).not.toBe(0);
        expect(result.stderr).not.toEqual('');
        expect(sanitizeOutput({ output: result.stderr })).toMatchSnapshot();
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
          expect(result.stdout).toContain('--what acceptance');
          expect(result.stderr).toMatch(/failed/);
          expect(result.stdout).toMatch(/failed/);
        });

        then('output matches snapshot', () => {
          expect(result.exitCode).not.toBe(0);
          expect(result.stderr).not.toEqual('');
          expect(sanitizeOutput({ output: result.stderr })).toMatchSnapshot();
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
        expect(result.exitCode).toBe(0);
        expect(sanitizeOutput({ output: result.stdout })).toMatchSnapshot();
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
        expect(result.stdout).toContain('failed');
      });

      then('output matches snapshot', () => {
        expect(result.exitCode).not.toBe(0);
        expect(result.stderr).not.toEqual('');
        expect(sanitizeOutput({ output: result.stderr })).toMatchSnapshot();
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
          mockKeyrack: 'unlock',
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
        expect(result.exitCode).toBe(0);
        expect(sanitizeOutput({ output: result.stdout })).toMatchSnapshot();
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
          mockKeyrack: 'unlock',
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
        expect(result.stdout).toContain('failed');
      });

      then('output matches snapshot', () => {
        expect(result.exitCode).not.toBe(0);
        expect(result.stderr).not.toEqual('');
        expect(sanitizeOutput({ output: result.stderr })).toMatchSnapshot();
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
          mockKeyrack: 'unlock',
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
        expect(result.exitCode).toBe(0);
        expect(sanitizeOutput({ output: result.stdout })).toMatchSnapshot();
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
          mockKeyrack: 'unlock',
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
        expect(result.stdout).toContain('failed');
      });

      then('output matches snapshot', () => {
        expect(result.exitCode).not.toBe(0);
        expect(result.stderr).not.toEqual('');
        expect(sanitizeOutput({ output: result.stderr })).toMatchSnapshot();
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
        expect(result.exitCode).toBe(0);
        expect(sanitizeOutput({ output: result.stdout })).toMatchSnapshot();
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
        expect(result.exitCode).toBe(0);
        expect(sanitizeOutput({ output: result.stdout })).toMatchSnapshot();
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
        expect(result.exitCode).toBe(0);
        expect(sanitizeOutput({ output: result.stdout })).toMatchSnapshot();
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
        expect(result.stdout).toMatch(/invalid|constraint|unsupported/i);
      });

      then('output matches snapshot', () => {
        expect(result.exitCode).not.toBe(0);
        expect(result.stderr).not.toEqual('');
        expect(sanitizeOutput({ output: result.stderr })).toMatchSnapshot();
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
        expect(result.stdout).toMatch(/--what|required/i);
      });

      then('output matches snapshot', () => {
        expect(result.exitCode).not.toBe(0);
        expect(result.stderr).not.toEqual('');
        expect(sanitizeOutput({ output: result.stderr })).toMatchSnapshot();
      });
    });
  });

  // ######################################################################
  // journey 18: real npm call (no mocks)
  // ######################################################################
  // .note = no CI skip: a 0-match scope exits 2 before npm runs, so no npx prompt can hang it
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
          expect(result.exitCode).toBe(2);
          expect(
            sanitizeOutput({ output: result.stdout || result.stderr }),
          ).toMatchSnapshot();
        });
      });
    },
  );

  // ######################################################################
  // journey 19: integration run through a keyrack unlock, with real npm
  // ######################################################################
  // .note = the keyrack is the fake rhx (its unlock prints the real render), so the case runs
  //         on every box and in CI. a real keyrack unlock needs an ehmpath keyrack host the CI
  //         runner lacks; that proof is its own task (F20), not a CI skip here
  given('[case19] integration test through a keyrack unlock', () => {
    when('[t0] --what integration unlocks keyrack', () => {
      const result = useThen('skill executes', () => {
        const { tempDir, env } = setupFixture({
          packageJson: {
            name: 'real-test-repo',
            scripts: {
              'test:integration': 'echo "integration test" && exit 0',
            },
          },
          jestConfigs: ['integration'],
          mockKeyrack: 'unlock',
          // no mockNpm - uses real npm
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

      then('keyrack was unlocked for ehmpath/test', () => {
        expect(result.stdout).toContain('keyrack: unlocked ehmpath/test');
      });

      then('output has treestruct shape', () => {
        expect(result.stdout).toContain('🐚 git.repo.test --what integration');
        expect(result.stdout).toMatch(/├─|└─/);
      });

      then('the run passed through the real npm', () => {
        expect(result.stdout).toContain('🎉 passed');
        expect(result.stderr).toEqual('');
      });

      then('output matches snapshot', () => {
        expect(result.stdout + result.stderr).toMatch(/keyrack/i);
        expect(
          sanitizeOutput({ output: result.stdout || result.stderr }),
        ).toMatchSnapshot();
      });
    });
  });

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
        expect(result.exitCode).toBe(0);
        expect(sanitizeOutput({ output: result.stdout })).toMatchSnapshot();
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
        expect(result.exitCode).toBe(0);
        expect(sanitizeOutput({ output: result.stdout })).toMatchSnapshot();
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
        expect(result.exitCode).toBe(0);
        expect(sanitizeOutput({ output: result.stdout })).toMatchSnapshot();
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
          mockKeyrack: 'unlock',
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
        expect(result.exitCode).toBe(0);
        expect(sanitizeOutput({ output: result.stdout })).toMatchSnapshot();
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
        expect(result.exitCode).toBe(0);
        expect(sanitizeOutput({ output: result.stdout })).toMatchSnapshot();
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
        expect(result.exitCode).toBe(0);
        expect(sanitizeOutput({ output: result.stdout })).toMatchSnapshot();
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
        expect(result.exitCode).toBe(2);
        expect(
          sanitizeOutput({ output: result.stdout || result.stderr }),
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
        expect(result.exitCode).toBe(1);
        expect(
          sanitizeOutput({ output: result.stdout || result.stderr }),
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
        expect(result.exitCode).toBe(0);
        expect(sanitizeOutput({ output: result.stdout })).toMatchSnapshot();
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
        expect(result.exitCode).toBe(0);
        expect(sanitizeOutput({ output: result.stdout })).toMatchSnapshot();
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
          mockKeyrack: 'unlock',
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
        expect(result.exitCode).toBe(0);
        expect(sanitizeOutput({ output: result.stdout })).toMatchSnapshot();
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
          mockKeyrack: 'unlock',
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
        expect(result.exitCode).toBe(0);
        expect(sanitizeOutput({ output: result.stdout })).toMatchSnapshot();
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
        expect(result.exitCode).toBe(0);
        expect(sanitizeOutput({ output: result.stdout })).toMatchSnapshot();
      });
    });
  });
});
