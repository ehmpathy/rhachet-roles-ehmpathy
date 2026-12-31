import { spawnSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import { genTempDir, given, then, useThen, when } from 'test-fns';

import { maskSpinnerTicks } from '@src/.test/maskSpinnerTicks';
import { setGroveIsolation } from '@src/.test/setGroveIsolation';

// isolate the grove: a private slot pool, so runs never queue on the box's pool
setGroveIsolation();

/**
 * .what = integration tests for git.repo.test.sh skill
 * .why = verify lint enforcement works correctly with proper exit codes and output
 */
describe('git.repo.test.sh', () => {
  const scriptPath = path.join(__dirname, 'git.repo.test.sh');

  // repo root for symlink to node_modules (required for jest --listTests)
  const repoRoot = path.join(__dirname, '../../../../..');

  /**
   * .what = run one git command in a temp repo; fail loud on any nonzero exit
   * .why = a silent setup failure would surface later as an unrelated mismatch
   */
  const runGitOrFail = (input: { args: string[]; cwd: string }): void => {
    const result = spawnSync('git', input.args, { cwd: input.cwd });
    if (result.status === 0) return;
    throw new Error(
      `test setup failed: git ${input.args.join(' ')} (status ${result.status}, signal ${result.signal}): ${String(result.stdout)} ${String(result.stderr ?? result.error?.message)}`,
    );
  };

  /**
   * .what = the exit code of a finished skill run; fail loud if it never exited
   * .why = a spawn failure or a signal death must never read as exit 1 (malfunction)
   */
  const asExitCode = (input: {
    result: ReturnType<typeof spawnSync>;
  }): number => {
    if (input.result.status !== null) return input.result.status;
    throw new Error(
      `skill run did not exit: signal ${input.result.signal}, error ${input.result.error?.message}`,
    );
  };

  /**
   * .what = run git.repo.test.sh in a temp git repo
   * .why = isolates tests from real repo state
   */
  const runInTempGitRepo = (args: {
    packageJson?: object | null;
    eslintConfig?: object | null;
    sourceFiles?: Record<string, string>;
    jestConfigs?: Array<'unit' | 'integration' | 'acceptance'>;
    testFiles?: Array<{
      type: 'unit' | 'integration' | 'acceptance';
      name: string;
    }>;
    symlinkNodeModules?: boolean;
    testTypesScript?: string;
    testFormatScript?: string;
    testLintScript?: string;
    testUnitScript?: string;
    testIntegrationScript?: string;
    testAcceptanceScript?: string;
    gitRepoTestArgs: string[];
  }): { stdout: string; stderr: string; exitCode: number; tempDir: string } => {
    const tempDir = genTempDir({ slug: 'git-repo-test', git: true });

    // create package.json
    if (args.packageJson !== null) {
      const pkgJson = args.packageJson ?? {
        name: 'test-repo',
        scripts: {
          ...(args.testTypesScript && { 'test:types': args.testTypesScript }),
          ...(args.testFormatScript && {
            'test:format': args.testFormatScript,
          }),
          ...(args.testLintScript && { 'test:lint': args.testLintScript }),
          ...(args.testUnitScript && { 'test:unit': args.testUnitScript }),
          ...(args.testIntegrationScript && {
            'test:integration': args.testIntegrationScript,
          }),
          ...(args.testAcceptanceScript && {
            'test:acceptance': args.testAcceptanceScript,
          }),
        },
      };
      fs.writeFileSync(
        path.join(tempDir, 'package.json'),
        JSON.stringify(pkgJson, null, 2),
      );
    }

    // create eslint config
    if (args.eslintConfig !== null) {
      const eslintConfig = args.eslintConfig ?? {
        rules: {
          'no-unused-vars': 'error',
        },
      };
      fs.writeFileSync(
        path.join(tempDir, '.eslintrc.json'),
        JSON.stringify(eslintConfig, null, 2),
      );
    }

    // create jest config files
    if (args.jestConfigs) {
      for (const configType of args.jestConfigs) {
        // use .js files to skip ts-jest compilation overhead
        // unit uses *.test.js but excludes *.integration.test.js and *.acceptance.test.js
        // integration/acceptance use their specific suffix
        const testMatch =
          configType === 'unit' ? '**/*.test.js' : `**/*.${configType}.test.js`;
        // unit must exclude other test types to avoid overlap
        const testPathIgnorePatterns =
          configType === 'unit'
            ? `testPathIgnorePatterns: ['.integration.test.js', '.acceptance.test.js'],`
            : '';
        // minimal config: no transforms, no test environment overhead
        const configContent = `
module.exports = {
  testMatch: ['${testMatch}'],
  ${testPathIgnorePatterns}
  transform: {},
  testEnvironment: 'node',
};
`;
        fs.writeFileSync(
          path.join(tempDir, `jest.${configType}.config.js`),
          configContent,
        );
      }
    }

    // create test files for scope filtering tests
    if (args.testFiles) {
      fs.mkdirSync(path.join(tempDir, 'src'), { recursive: true });
      for (const testFile of args.testFiles) {
        // use .js to skip ts-jest compilation overhead
        const suffix =
          testFile.type === 'unit' ? 'test.js' : `${testFile.type}.test.js`;
        const filePath = path.join(
          tempDir,
          'src',
          `${testFile.name}.${suffix}`,
        );
        fs.writeFileSync(
          filePath,
          `describe('${testFile.name}', () => { it('passes', () => {}); });\n`,
        );
      }
    }

    // symlink node_modules for jest --listTests to work
    if (args.symlinkNodeModules) {
      fs.symlinkSync(
        path.join(repoRoot, 'node_modules'),
        path.join(tempDir, 'node_modules'),
      );
    }

    // create source files
    if (args.sourceFiles) {
      for (const [filePath, content] of Object.entries(args.sourceFiles)) {
        const fullPath = path.join(tempDir, filePath);
        fs.mkdirSync(path.dirname(fullPath), { recursive: true });
        fs.writeFileSync(fullPath, content);
      }
    }

    // commit all files on main to establish git history
    // required for --changedSince=main to work in plan mode
    runGitOrFail({ args: ['add', '.'], cwd: tempDir });
    // (--allow-empty: a case may provision no files at all, as [case4] does)
    runGitOrFail({
      args: ['commit', '--allow-empty', '-m', 'initial'],
      cwd: tempDir,
    });

    // rename branch to 'main' for cross-environment consistency
    runGitOrFail({ args: ['branch', '-M', 'main'], cwd: tempDir });

    // run git.repo.test.sh
    const result = spawnSync('bash', [scriptPath, ...args.gitRepoTestArgs], {
      cwd: tempDir,
      encoding: 'utf-8',
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    return {
      stdout: result.stdout ?? '',
      stderr: result.stderr ?? '',
      exitCode: asExitCode({ result }),
      tempDir,
    };
  };

  /**
   * .what = sanitize stdout for snapshot stability
   * .why = temp dir paths, timestamps, and elapsed times change between runs
   */
  const sanitizeOutput = (input: { output: string }): string =>
    maskSpinnerTicks(input.output)
      .replace(/\/tmp\/[^\s]+/g, '/tmp/TEMP_DIR')
      .replace(/\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}Z/g, 'ISOTIME')
      // mask elapsed times: (0s), (5s), (123s) -> (Xs)
      .replace(/\((\d+)s\)/g, '(Xs)')
      // mask time stats: time: 2s -> time: Xs
      .replace(/time: \d+s/g, 'time: Xs')
      // mask npm command line in dim text (appears in some envs, not others)
      // e.g., [2m$ echo "npm ERR!..."[22m
      .replace(/\[2m\$ [^\n]*\[22m\n?/g, '')
      // collapse a run of spinner ticks to one: the count tracks host speed
      .replace(/(^[^\n]*💤 inflight \(Xs\)\n)+/gm, '$1')
      // collapse the keyrack refusal frame to one shape: the frame tracks
      // ambient keyrack state; the message is the signal
      // (rule.require.hermetic-tests)
      .replace(
        /✋ ConstraintError: ([^\n]*)\n\s+├─ owner: [^\n]*\n\s+└─ ran: [^\n]*/g,
        '✋ ConstraintError: $1',
      );

  given('[case1] lint passes', () => {
    when('[t0] `rhx git.repo.test --what lint` is run', () => {
      then('exit code is 0', () => {
        const result = runInTempGitRepo({
          sourceFiles: {
            'src/valid.js': 'const x = 1;\nconsole.log(x);\n',
          },
          testLintScript: 'echo "lint passed"',
          gitRepoTestArgs: ['--what', 'lint'],
        });

        expect(result.exitCode).toBe(0);
      });

      then(
        'stdout shows turtle success summary (per rule.require.skill-output-streams)',
        () => {
          const result = runInTempGitRepo({
            sourceFiles: {
              'src/valid.js': 'const x = 1;\nconsole.log(x);\n',
            },
            testLintScript: 'echo "lint passed"',
            gitRepoTestArgs: ['--what', 'lint'],
          });

          // success: output to stdout only (per rule)
          // progressive output starts with "lets ride..." header
          expect(result.stdout).toContain('lets ride');
          expect(result.stdout).toContain('git.repo.test --what lint');
        },
      );

      then('stdout shows status: passed', () => {
        const result = runInTempGitRepo({
          sourceFiles: {
            'src/valid.js': 'const x = 1;\nconsole.log(x);\n',
          },
          testLintScript: 'echo "lint passed"',
          gitRepoTestArgs: ['--what', 'lint'],
        });

        expect(result.stdout).toContain('🎉 passed');
      });

      then('stdout does NOT show log path (no log on success)', () => {
        const result = runInTempGitRepo({
          sourceFiles: {
            'src/valid.js': 'const x = 1;\nconsole.log(x);\n',
          },
          testLintScript: 'echo "lint passed"',
          gitRepoTestArgs: ['--what', 'lint'],
        });

        expect(result.stdout).not.toContain('.stdout.log');
      });

      then('no log file is created on success', () => {
        const result = runInTempGitRepo({
          sourceFiles: {
            'src/valid.js': 'const x = 1;\nconsole.log(x);\n',
          },
          testLintScript: 'echo "lint passed"',
          gitRepoTestArgs: ['--what', 'lint'],
        });

        const logDir = path.join(
          result.tempDir,
          '.log/role=mechanic/skill=git.repo.test/what=lint',
        );
        expect(fs.existsSync(logDir)).toBe(true);
        const logFiles = fs
          .readdirSync(logDir)
          .filter((f) => f.endsWith('.stdout.log'));
        expect(logFiles.length).toBe(0);
      });

      then(
        'stderr is empty on success (per rule.require.skill-output-streams)',
        () => {
          const result = runInTempGitRepo({
            sourceFiles: {
              'src/valid.js': 'const x = 1;\nconsole.log(x);\n',
            },
            testLintScript: 'echo "lint passed"',
            gitRepoTestArgs: ['--what', 'lint'],
          });

          expect(result.stderr).toBe('');
        },
      );

      then('output matches snapshot', () => {
        const result = runInTempGitRepo({
          sourceFiles: {
            'src/valid.js': 'const x = 1;\nconsole.log(x);\n',
          },
          testLintScript: 'echo "lint passed"',
          gitRepoTestArgs: ['--what', 'lint'],
        });

        // success output goes to stdout
        expect(result.stdout).toContain('🎉 passed');
        expect(sanitizeOutput({ output: result.stdout })).toMatchSnapshot();
      });
    });
  });

  given('[case2] lint fails', () => {
    when('[t0] `rhx git.repo.test --what lint` is run', () => {
      then('exit code is 2', () => {
        const result = runInTempGitRepo({
          sourceFiles: {
            'src/broken.js': 'const unused = 1;\n',
          },
          testLintScript: 'echo "3 errors, 4 warnings" && exit 1',
          gitRepoTestArgs: ['--what', 'lint'],
        });

        expect(result.exitCode).toBe(2);
      });

      then('stderr shows turtle failure summary', () => {
        const result = runInTempGitRepo({
          sourceFiles: {
            'src/broken.js': 'const unused = 1;\n',
          },
          testLintScript: 'echo "3 errors, 4 warnings" && exit 1',
          gitRepoTestArgs: ['--what', 'lint'],
        });

        expect(result.stderr).toContain('bummer dude');
        expect(result.stderr).toContain('git.repo.test --what lint');
      });

      then('stderr shows status: failed', () => {
        const result = runInTempGitRepo({
          sourceFiles: {
            'src/broken.js': 'const unused = 1;\n',
          },
          testLintScript: 'echo "3 errors, 4 warnings" && exit 1',
          gitRepoTestArgs: ['--what', 'lint'],
        });

        expect(result.stderr).toContain('✋ failed');
      });

      then('stderr shows defect count', () => {
        const result = runInTempGitRepo({
          sourceFiles: {
            'src/broken.js': 'const unused = 1;\n',
          },
          testLintScript: 'echo "3 errors, 4 warnings" && exit 1',
          gitRepoTestArgs: ['--what', 'lint'],
        });

        expect(result.stderr).toContain('defects: 3');
      });

      then('stderr shows log path', () => {
        const result = runInTempGitRepo({
          sourceFiles: {
            'src/broken.js': 'const unused = 1;\n',
          },
          testLintScript: 'echo "3 errors, 4 warnings" && exit 1',
          gitRepoTestArgs: ['--what', 'lint'],
        });

        expect(result.stderr).toContain(
          '.log/role=mechanic/skill=git.repo.test/',
        );
      });

      then('stderr shows tip to try npm run fix', () => {
        const result = runInTempGitRepo({
          sourceFiles: {
            'src/broken.js': 'const unused = 1;\n',
          },
          testLintScript: 'echo "3 errors, 4 warnings" && exit 1',
          gitRepoTestArgs: ['--what', 'lint'],
        });

        expect(result.stderr).toContain('npm run fix');
      });

      then('stdout has progressive output (header + summary)', () => {
        const result = runInTempGitRepo({
          sourceFiles: {
            'src/broken.js': 'const unused = 1;\n',
          },
          testLintScript: 'echo "3 errors, 4 warnings" && exit 1',
          gitRepoTestArgs: ['--what', 'lint'],
        });

        // failure: both stdout and stderr have output (per rule)
        expect(result.stdout).toContain('lets ride');
        expect(result.stdout).toContain('✋ failed');
      });

      then('output matches snapshot', () => {
        const result = runInTempGitRepo({
          sourceFiles: {
            'src/broken.js': 'const unused = 1;\n',
          },
          testLintScript: 'echo "3 errors, 4 warnings" && exit 1',
          gitRepoTestArgs: ['--what', 'lint'],
        });

        expect(result.stderr).toContain('✋ failed');
        expect(sanitizeOutput({ output: result.stderr })).toMatchSnapshot();
      });
    });
  });

  given('[case3] npm error (malfunction)', () => {
    when('[t0] `rhx git.repo.test --what lint` is run', () => {
      then('exit code is 1', () => {
        const result = runInTempGitRepo({
          sourceFiles: {
            'src/file.js': 'const x = 1;\n',
          },
          testLintScript: 'echo "npm ERR! command not found" >&2 && exit 127',
          gitRepoTestArgs: ['--what', 'lint'],
        });

        expect(result.exitCode).toBe(1);
      });

      then('stderr contains error', () => {
        const result = runInTempGitRepo({
          sourceFiles: {
            'src/file.js': 'const x = 1;\n',
          },
          testLintScript: 'echo "npm ERR! command not found" >&2 && exit 127',
          gitRepoTestArgs: ['--what', 'lint'],
        });

        expect(result.stderr).toContain('npm ERR!');
        expect(result.stdout).toContain('npm ERR!');
      });

      then('output matches snapshot', () => {
        const result = runInTempGitRepo({
          sourceFiles: {
            'src/file.js': 'const x = 1;\n',
          },
          testLintScript: 'echo "npm ERR! command not found" >&2 && exit 127',
          gitRepoTestArgs: ['--what', 'lint'],
        });

        expect(result.stderr).toContain('npm ERR!');
        expect(sanitizeOutput({ output: result.stderr })).toMatchSnapshot();
      });
    });
  });

  given('[case4] no package.json', () => {
    when('[t0] `rhx git.repo.test --what lint` is run', () => {
      then('exit code is 2', () => {
        const result = runInTempGitRepo({
          packageJson: null,
          eslintConfig: null,
          gitRepoTestArgs: ['--what', 'lint'],
        });

        expect(result.exitCode).toBe(2);
      });

      then('stderr explains absent package.json', () => {
        const result = runInTempGitRepo({
          packageJson: null,
          eslintConfig: null,
          gitRepoTestArgs: ['--what', 'lint'],
        });

        expect(result.stderr).toContain('no package.json');
        expect(result.stdout).toContain('no package.json');
      });

      then('output matches snapshot', () => {
        const result = runInTempGitRepo({
          packageJson: null,
          eslintConfig: null,
          gitRepoTestArgs: ['--what', 'lint'],
        });

        expect(result.stderr).toContain('no package.json');
        expect(sanitizeOutput({ output: result.stderr })).toMatchSnapshot();
      });
    });
  });

  given('[case5] log directory findsert', () => {
    when('[t0] `rhx git.repo.test --what lint` is run', () => {
      then('log directory is created', () => {
        const result = runInTempGitRepo({
          sourceFiles: {
            'src/valid.js': 'const x = 1;\nconsole.log(x);\n',
          },
          testLintScript: 'echo "lint passed"',
          gitRepoTestArgs: ['--what', 'lint'],
        });

        const logDir = path.join(
          result.tempDir,
          '.log/role=mechanic/skill=git.repo.test/what=lint',
        );
        expect(fs.existsSync(logDir)).toBe(true);
      });

      then('.gitignore is created in log directory', () => {
        const result = runInTempGitRepo({
          sourceFiles: {
            'src/valid.js': 'const x = 1;\nconsole.log(x);\n',
          },
          testLintScript: 'echo "lint passed"',
          gitRepoTestArgs: ['--what', 'lint'],
        });

        const gitignorePath = path.join(
          result.tempDir,
          '.log/role=mechanic/skill=git.repo.test/what=lint/.gitignore',
        );
        expect(fs.existsSync(gitignorePath)).toBe(true);
      });

      then('.gitignore contains self-ignore pattern', () => {
        const result = runInTempGitRepo({
          sourceFiles: {
            'src/valid.js': 'const x = 1;\nconsole.log(x);\n',
          },
          testLintScript: 'echo "lint passed"',
          gitRepoTestArgs: ['--what', 'lint'],
        });

        const gitignorePath = path.join(
          result.tempDir,
          '.log/role=mechanic/skill=git.repo.test/what=lint/.gitignore',
        );
        const content = fs.readFileSync(gitignorePath, 'utf-8');
        expect(content).toContain('*');
      });
    });
  });

  given('[case6] log file content (only on errors)', () => {
    when('[t0] lint has errors', () => {
      then('log file is created and contains full npm stdout', () => {
        const result = runInTempGitRepo({
          sourceFiles: {
            'src/broken.js': 'const unused = 1;\n',
          },
          testLintScript: 'echo "3 errors, 4 warnings\nline2\nline3" && exit 1',
          gitRepoTestArgs: ['--what', 'lint'],
        });

        const logDir = path.join(
          result.tempDir,
          '.log/role=mechanic/skill=git.repo.test/what=lint',
        );
        const logFiles = fs
          .readdirSync(logDir)
          .filter((f) => f.endsWith('.stdout.log'));
        expect(logFiles.length).toBeGreaterThan(0);

        const logContent = fs.readFileSync(
          path.join(logDir, logFiles[0]!),
          'utf-8',
        );
        expect(logContent).toContain('3 errors');
      });
    });
  });

  given('[case7] argument validation', () => {
    when('[t0] --what is omitted', () => {
      then('exit code is 2', () => {
        const result = runInTempGitRepo({
          gitRepoTestArgs: [],
        });

        expect(result.exitCode).toBe(2);
      });

      then('stderr shows error about --what required', () => {
        const result = runInTempGitRepo({
          gitRepoTestArgs: [],
        });

        expect(result.stderr).toContain('--what is required');
        expect(result.stdout).toContain('--what is required');
      });

      then('output matches snapshot', () => {
        const result = runInTempGitRepo({
          gitRepoTestArgs: [],
        });

        expect(result.stderr).toContain('--what is required');
        expect(sanitizeOutput({ output: result.stderr })).toMatchSnapshot();
      });
    });

    when('[t1] --what has unsupported value', () => {
      then('exit code is 2', () => {
        const result = runInTempGitRepo({
          gitRepoTestArgs: ['--what', 'foobar'],
        });

        expect(result.exitCode).toBe(2);
      });

      then('stderr shows error about invalid --what value', () => {
        const result = runInTempGitRepo({
          gitRepoTestArgs: ['--what', 'foobar'],
        });

        expect(result.stderr).toContain("invalid --what value 'foobar'");
        expect(result.stderr).toContain(
          'valid values: types | format | lint | unit | integration | acceptance | all',
        );
      });

      then('output matches snapshot', () => {
        const result = runInTempGitRepo({
          gitRepoTestArgs: ['--what', 'foobar'],
        });

        expect(result.stderr).toContain("invalid --what value 'foobar'");
        expect(sanitizeOutput({ output: result.stderr })).toMatchSnapshot();
      });
    });
  });

  given('[case8] not in git repo', () => {
    when('[t0] run outside any git repo', () => {
      then('exit code is 2 and shows error', () => {
        const tempDir = genTempDir({ slug: 'no-git-repo' });

        fs.writeFileSync(
          path.join(tempDir, 'package.json'),
          JSON.stringify({ name: 'test', scripts: { 'test:lint': 'echo ok' } }),
        );

        const result = spawnSync('bash', [scriptPath, '--what', 'lint'], {
          cwd: tempDir,
          encoding: 'utf-8',
          stdio: ['pipe', 'pipe', 'pipe'],
        });

        expect(result.status).toBe(2);
        expect(result.stderr).toContain('not in a git repository');
      });

      then('output matches snapshot', () => {
        const tempDir = genTempDir({ slug: 'no-git-repo' });

        fs.writeFileSync(
          path.join(tempDir, 'package.json'),
          JSON.stringify({ name: 'test', scripts: { 'test:lint': 'echo ok' } }),
        );

        const result = spawnSync('bash', [scriptPath, '--what', 'lint'], {
          cwd: tempDir,
          encoding: 'utf-8',
          stdio: ['pipe', 'pipe', 'pipe'],
        });

        expect(result.stderr).toContain('not in a git repository');
        expect(
          sanitizeOutput({ output: result.stderr ?? '' }),
        ).toMatchSnapshot();
      });
    });
  });

  given('[case9] no test:lint script in package.json', () => {
    when('[t0] `rhx git.repo.test --what lint` is run (default)', () => {
      then('exit code is 2 (constraint)', () => {
        const result = runInTempGitRepo({
          packageJson: { name: 'test-repo', scripts: {} },
          gitRepoTestArgs: ['--what', 'lint'],
        });

        expect(result.exitCode).toBe(2);
      });

      then('stderr shows error about absent command', () => {
        const result = runInTempGitRepo({
          packageJson: { name: 'test-repo', scripts: {} },
          gitRepoTestArgs: ['--what', 'lint'],
        });

        expect(result.stderr).toContain("no 'test:lint' command");
      });

      then('output matches snapshot', () => {
        const result = runInTempGitRepo({
          packageJson: { name: 'test-repo', scripts: {} },
          gitRepoTestArgs: ['--what', 'lint'],
        });

        expect(result.stderr).toContain("no 'test:lint' command");
        expect(sanitizeOutput({ output: result.stderr })).toMatchSnapshot();
      });
    });

    when(
      '[t1] `rhx git.repo.test --what lint --when hook.onStop` is run',
      () => {
        then('exit code is 0 (silent success)', () => {
          const result = runInTempGitRepo({
            packageJson: { name: 'test-repo', scripts: {} },
            gitRepoTestArgs: ['--what', 'lint', '--when', 'hook.onStop'],
          });

          expect(result.exitCode).toBe(0);
        });

        then('stdout is empty (silent)', () => {
          const result = runInTempGitRepo({
            packageJson: { name: 'test-repo', scripts: {} },
            gitRepoTestArgs: ['--what', 'lint', '--when', 'hook.onStop'],
          });

          expect(result.stdout).toBe('');
        });

        then('stderr is empty (silent)', () => {
          const result = runInTempGitRepo({
            packageJson: { name: 'test-repo', scripts: {} },
            gitRepoTestArgs: ['--what', 'lint', '--when', 'hook.onStop'],
          });

          expect(result.stderr).toBe('');
        });
      },
    );
  });

  given('[case10] lint exits with non-zero (warnings or errors)', () => {
    when('[t0] lint exits with code 1', () => {
      then('exit code is 2 (failure)', () => {
        const result = runInTempGitRepo({
          sourceFiles: {
            'src/file.js': 'const x = 1;\n',
          },
          testLintScript: 'echo "4 warnings" && exit 1',
          gitRepoTestArgs: ['--what', 'lint'],
        });

        expect(result.exitCode).toBe(2);
      });

      then('stderr shows failure summary', () => {
        const result = runInTempGitRepo({
          sourceFiles: {
            'src/file.js': 'const x = 1;\n',
          },
          testLintScript: 'echo "4 warnings" && exit 1',
          gitRepoTestArgs: ['--what', 'lint'],
        });

        expect(result.stderr).toContain('bummer dude');
        expect(result.stderr).toContain('✋ failed');
      });

      then('log file is created (failure persists logs)', () => {
        const result = runInTempGitRepo({
          sourceFiles: {
            'src/file.js': 'const x = 1;\n',
          },
          testLintScript: 'echo "4 warnings" && exit 1',
          gitRepoTestArgs: ['--what', 'lint'],
        });

        const logDir = path.join(
          result.tempDir,
          '.log/role=mechanic/skill=git.repo.test/what=lint',
        );
        expect(fs.existsSync(logDir)).toBe(true);
        const logFiles = fs
          .readdirSync(logDir)
          .filter((f) => f.endsWith('.stdout.log'));
        expect(logFiles.length).toBeGreaterThan(0);
      });

      then('output matches snapshot', () => {
        const result = runInTempGitRepo({
          sourceFiles: {
            'src/file.js': 'const x = 1;\n',
          },
          testLintScript: 'echo "4 warnings" && exit 1',
          gitRepoTestArgs: ['--what', 'lint'],
        });

        expect(result.stderr).toContain('✋ failed');
        expect(sanitizeOutput({ output: result.stderr })).toMatchSnapshot();
      });
    });
  });

  given('[case11] types passes', () => {
    when('[t0] `rhx git.repo.test --what types` is run', () => {
      then('exit code is 0', () => {
        const result = runInTempGitRepo({
          testTypesScript: 'echo "types ok"',
          gitRepoTestArgs: ['--what', 'types'],
        });

        expect(result.exitCode).toBe(0);
      });

      then('stdout shows success summary', () => {
        const result = runInTempGitRepo({
          testTypesScript: 'echo "types ok"',
          gitRepoTestArgs: ['--what', 'types'],
        });

        expect(result.stdout).toContain('lets ride');
        expect(result.stdout).toContain('🎉 passed');
      });

      then('output matches snapshot', () => {
        const result = runInTempGitRepo({
          testTypesScript: 'echo "types ok"',
          gitRepoTestArgs: ['--what', 'types'],
        });

        expect(sanitizeOutput({ output: result.stdout })).toMatchSnapshot();
      });
    });
  });

  given('[case12] types fails', () => {
    when('[t0] `rhx git.repo.test --what types` is run', () => {
      then('exit code is 2', () => {
        const result = runInTempGitRepo({
          testTypesScript: 'echo "TS2322: Type error" && exit 1',
          gitRepoTestArgs: ['--what', 'types'],
        });

        expect(result.exitCode).toBe(2);
      });

      then('stderr shows failure summary', () => {
        const result = runInTempGitRepo({
          testTypesScript: 'echo "TS2322: Type error" && exit 1',
          gitRepoTestArgs: ['--what', 'types'],
        });

        expect(result.stderr).toContain('bummer dude');
        expect(result.stderr).toContain('failed');
      });

      then('output matches snapshot', () => {
        const result = runInTempGitRepo({
          testTypesScript: 'echo "TS2322: Type error" && exit 1',
          gitRepoTestArgs: ['--what', 'types'],
        });

        expect(sanitizeOutput({ output: result.stderr })).toMatchSnapshot();
      });
    });
  });

  given('[case13] format passes', () => {
    when('[t0] `rhx git.repo.test --what format` is run', () => {
      then('exit code is 0', () => {
        const result = runInTempGitRepo({
          testFormatScript: 'echo "format ok"',
          gitRepoTestArgs: ['--what', 'format'],
        });

        expect(result.exitCode).toBe(0);
      });

      then('stdout shows success summary', () => {
        const result = runInTempGitRepo({
          testFormatScript: 'echo "format ok"',
          gitRepoTestArgs: ['--what', 'format'],
        });

        expect(result.stdout).toContain('lets ride');
        expect(result.stdout).toContain('🎉 passed');
      });

      then('output matches snapshot', () => {
        const result = runInTempGitRepo({
          testFormatScript: 'echo "format ok"',
          gitRepoTestArgs: ['--what', 'format'],
        });

        expect(sanitizeOutput({ output: result.stdout })).toMatchSnapshot();
      });
    });
  });

  given('[case14] format fails', () => {
    when('[t0] `rhx git.repo.test --what format` is run', () => {
      then('exit code is 2', () => {
        const result = runInTempGitRepo({
          testFormatScript: 'echo "formatting error" && exit 1',
          gitRepoTestArgs: ['--what', 'format'],
        });

        expect(result.exitCode).toBe(2);
      });

      then('stderr shows failure summary', () => {
        const result = runInTempGitRepo({
          testFormatScript: 'echo "formatting error" && exit 1',
          gitRepoTestArgs: ['--what', 'format'],
        });

        expect(result.stderr).toContain('bummer dude');
        expect(result.stderr).toContain('failed');
      });

      then('output matches snapshot', () => {
        const result = runInTempGitRepo({
          testFormatScript: 'echo "formatting error" && exit 1',
          gitRepoTestArgs: ['--what', 'format'],
        });

        expect(sanitizeOutput({ output: result.stderr })).toMatchSnapshot();
      });
    });
  });

  given('[case15] no test:types command in package.json', () => {
    when('[t0] `rhx git.repo.test --what types` is run (default)', () => {
      then('exit code is 2 (constraint)', () => {
        const result = runInTempGitRepo({
          packageJson: { name: 'test-repo', scripts: {} },
          gitRepoTestArgs: ['--what', 'types'],
        });

        expect(result.exitCode).toBe(2);
      });

      then('stderr shows error about absent command', () => {
        const result = runInTempGitRepo({
          packageJson: { name: 'test-repo', scripts: {} },
          gitRepoTestArgs: ['--what', 'types'],
        });

        expect(result.stderr).toContain("no 'test:types' command");
      });
    });

    when(
      '[t1] `rhx git.repo.test --what types --when hook.onStop` is run',
      () => {
        then('exit code is 0 (silent success)', () => {
          const result = runInTempGitRepo({
            packageJson: { name: 'test-repo', scripts: {} },
            gitRepoTestArgs: ['--what', 'types', '--when', 'hook.onStop'],
          });

          expect(result.exitCode).toBe(0);
        });

        then('stdout is empty (silent)', () => {
          const result = runInTempGitRepo({
            packageJson: { name: 'test-repo', scripts: {} },
            gitRepoTestArgs: ['--what', 'types', '--when', 'hook.onStop'],
          });

          expect(result.stdout).toBe('');
        });

        then('stderr is empty (silent)', () => {
          const result = runInTempGitRepo({
            packageJson: { name: 'test-repo', scripts: {} },
            gitRepoTestArgs: ['--what', 'types', '--when', 'hook.onStop'],
          });

          expect(result.stderr).toBe('');
        });
      },
    );
  });

  given('[case16] no test:format command in package.json', () => {
    when('[t0] `rhx git.repo.test --what format` is run (default)', () => {
      then('exit code is 2 (constraint)', () => {
        const result = runInTempGitRepo({
          packageJson: { name: 'test-repo', scripts: {} },
          gitRepoTestArgs: ['--what', 'format'],
        });

        expect(result.exitCode).toBe(2);
      });

      then('stderr shows error about absent command', () => {
        const result = runInTempGitRepo({
          packageJson: { name: 'test-repo', scripts: {} },
          gitRepoTestArgs: ['--what', 'format'],
        });

        expect(result.stderr).toContain("no 'test:format' command");
      });
    });

    when(
      '[t1] `rhx git.repo.test --what format --when hook.onStop` is run',
      () => {
        then('exit code is 0 (silent success)', () => {
          const result = runInTempGitRepo({
            packageJson: { name: 'test-repo', scripts: {} },
            gitRepoTestArgs: ['--what', 'format', '--when', 'hook.onStop'],
          });

          expect(result.exitCode).toBe(0);
        });

        then('stdout is empty (silent)', () => {
          const result = runInTempGitRepo({
            packageJson: { name: 'test-repo', scripts: {} },
            gitRepoTestArgs: ['--what', 'format', '--when', 'hook.onStop'],
          });

          expect(result.stdout).toBe('');
        });

        then('stderr is empty (silent)', () => {
          const result = runInTempGitRepo({
            packageJson: { name: 'test-repo', scripts: {} },
            gitRepoTestArgs: ['--what', 'format', '--when', 'hook.onStop'],
          });

          expect(result.stderr).toBe('');
        });
      },
    );
  });

  given('[case17] comma-separated --what values', () => {
    when('[t0] `rhx git.repo.test --what types,format` is run', () => {
      then('exit code is 0 (all pass)', () => {
        const result = runInTempGitRepo({
          testTypesScript: 'echo "types ok"',
          testFormatScript: 'echo "format ok"',
          gitRepoTestArgs: ['--what', 'types,format'],
        });

        expect(result.exitCode).toBe(0);
      });

      then('stdout shows both test sections', () => {
        const result = runInTempGitRepo({
          testTypesScript: 'echo "types ok"',
          testFormatScript: 'echo "format ok"',
          gitRepoTestArgs: ['--what', 'types,format'],
        });

        expect(result.stdout).toContain('git.repo.test --what types');
        expect(result.stdout).toContain('git.repo.test --what format');
      });

      then('output matches snapshot', () => {
        const result = runInTempGitRepo({
          testTypesScript: 'echo "types ok"',
          testFormatScript: 'echo "format ok"',
          gitRepoTestArgs: ['--what', 'types,format'],
        });

        expect(sanitizeOutput({ output: result.stdout })).toMatchSnapshot();
      });
    });

    when('[t1] first type fails', () => {
      then('exit code is 2 (stops at first failure)', () => {
        const result = runInTempGitRepo({
          testTypesScript: 'echo "type error" && exit 1',
          testFormatScript: 'echo "format ok"',
          gitRepoTestArgs: ['--what', 'types,format'],
        });

        expect(result.exitCode).toBe(2);
      });

      then('stdout shows only first test section', () => {
        const result = runInTempGitRepo({
          testTypesScript: 'echo "type error" && exit 1',
          testFormatScript: 'echo "format ok"',
          gitRepoTestArgs: ['--what', 'types,format'],
        });

        expect(result.stdout).toContain('git.repo.test --what types');
        expect(result.stdout).not.toContain('git.repo.test --what format');
      });
    });
  });

  given('[case18] invalid type in comma-separated list', () => {
    when('[t0] `rhx git.repo.test --what types,invalid` is run', () => {
      then('exit code is 2', () => {
        const result = runInTempGitRepo({
          testTypesScript: 'echo "types ok"',
          gitRepoTestArgs: ['--what', 'types,invalid'],
        });

        expect(result.exitCode).toBe(2);
      });

      then('stderr shows error about invalid type', () => {
        const result = runInTempGitRepo({
          testTypesScript: 'echo "types ok"',
          gitRepoTestArgs: ['--what', 'types,invalid'],
        });

        expect(result.stderr).toContain("invalid type 'invalid'");
      });
    });
  });

  given('[case19] --scope matches 0 files', () => {
    when(
      '[t0] `rhx git.repo.test --what unit --scope nonexistent-pattern-xyz` is run',
      () => {
        const result = useThen('command executes', () =>
          runInTempGitRepo({
            jestConfigs: ['unit'],
            testUnitScript: 'jest --config jest.unit.config.js',
            symlinkNodeModules: true,
            gitRepoTestArgs: [
              '--what',
              'unit',
              '--scope',
              'nonexistent-pattern-xyz-12345',
            ],
          }),
        );

        then('exit code is 2 (constraint)', () => {
          expect(result.exitCode).toBe(2);
        });

        then('stdout shows scope matched 0 files', () => {
          expect(result.stdout).toContain('matched: 0 files');
        });

        then('stderr shows error about no files matched', () => {
          // in plan mode (default), 0 matches shows error
          expect(result.stderr).toContain('error: no files matched');
        });

        then(
          'output does NOT show inflight timer (failfast before timer start)',
          () => {
            // should NOT have timer output since we failfast before timer start
            expect(result.stdout).not.toContain('inflight');
          },
        );

        // the refusal goes to both streams, so the two snapshots match by design
        then('stdout matches snapshot', () => {
          expect(sanitizeOutput({ output: result.stdout })).toMatchSnapshot();
        });

        then('stderr matches snapshot', () => {
          expect(sanitizeOutput({ output: result.stderr })).toMatchSnapshot();
        });
      },
    );

    when(
      '[t1] `rhx git.repo.test --what unit --scope another-nonexistent --mode apply` is run',
      () => {
        // .why = "fails fast" means the suite never starts on 0 matches. the
        //        suite command drops a marker if it runs, so absence proves the
        //        failfast held — a proof that holds on a busy machine, where a
        //        wall-clock bound measured only jest's start-up
        const result = useThen('command executes', () =>
          runInTempGitRepo({
            jestConfigs: ['unit'],
            testUnitScript:
              'touch suite-ran.marker && jest --config jest.unit.config.js',
            symlinkNodeModules: true,
            gitRepoTestArgs: [
              '--what',
              'unit',
              '--scope',
              'another-nonexistent-xyz-12345',
              '--mode',
              'apply',
            ],
          }),
        );

        then('exit code is 2 (constraint)', () => {
          expect(result.exitCode).toBe(2);
          expect(result.stdout).toContain('matched: 0 files');
        });

        then('the suite command never ran (failfast before the run)', () => {
          expect(
            fs.existsSync(path.join(result.tempDir, 'suite-ran.marker')),
          ).toBe(false);
        });

        then('no inflight timer started', () => {
          expect(result.stdout).not.toContain('inflight');
        });
      },
    );
  });

  given('[case20] --scope matches some files (apply mode)', () => {
    when(
      '[t0] `rhx git.repo.test --what unit --scope myfeature --mode apply` is run',
      () => {
        const result = useThen('command executes', () =>
          runInTempGitRepo({
            jestConfigs: ['unit'],
            testUnitScript: 'jest --config jest.unit.config.js',
            testFiles: [{ type: 'unit', name: 'myfeature' }],
            symlinkNodeModules: true,
            gitRepoTestArgs: [
              '--what',
              'unit',
              '--scope',
              'myfeature',
              '--mode',
              'apply',
            ],
          }),
        );

        then('stdout shows matched files count > 0', () => {
          // should show matched count (myfeature test file matches)
          expect(result.stdout).toMatch(/matched: [1-9]\d* files/);
        });

        then('output shows inflight timer (test actually runs)', () => {
          // should have timer output since test runs (apply mode)
          expect(result.stdout).toContain('inflight');
        });
      },
    );
  });

  given('[case21] jest config file absent', () => {
    when(
      '[t0] `rhx git.repo.test --what unit` is run without jest.unit.config.ts',
      () => {
        then('exit code is 2 (constraint)', () => {
          const result = runInTempGitRepo({
            packageJson: {
              name: 'test-repo',
              scripts: {
                'test:unit': 'jest',
              },
            },
            // no jest.unit.config.ts created
            gitRepoTestArgs: ['--what', 'unit'],
          });

          expect(result.exitCode).toBe(2);
        });

        then('stdout shows config file not found error', () => {
          const result = runInTempGitRepo({
            packageJson: {
              name: 'test-repo',
              scripts: {
                'test:unit': 'jest',
              },
            },
            gitRepoTestArgs: ['--what', 'unit'],
          });

          expect(result.stdout).toContain('jest.unit.config.ts not found');
          expect(result.stdout).toContain('status: constraint');
        });

        then('stderr shows same error (per output streams rule)', () => {
          const result = runInTempGitRepo({
            packageJson: {
              name: 'test-repo',
              scripts: {
                'test:unit': 'jest',
              },
            },
            gitRepoTestArgs: ['--what', 'unit'],
          });

          expect(result.stderr).toContain('jest.unit.config.ts not found');
        });

        then('output matches snapshot', () => {
          const result = runInTempGitRepo({
            packageJson: {
              name: 'test-repo',
              scripts: {
                'test:unit': 'jest',
              },
            },
            gitRepoTestArgs: ['--what', 'unit'],
          });

          expect(sanitizeOutput({ output: result.stdout })).toMatchSnapshot();
        });
      },
    );

    when(
      '[t1] `rhx git.repo.test --what integration` is run without jest.integration.config.ts',
      () => {
        then('exit code is 2 and mentions integration config', () => {
          const result = runInTempGitRepo({
            packageJson: {
              name: 'test-repo',
              scripts: {
                'test:integration': 'jest',
              },
            },
            gitRepoTestArgs: ['--what', 'integration'],
          });

          expect(result.exitCode).toBe(2);
          expect(result.stdout).toContain(
            'jest.integration.config.ts not found',
          );
        });
      },
    );

    when(
      '[t2] `rhx git.repo.test --what lint` is run (no config needed)',
      () => {
        then('does NOT failfast for absent config (lint uses eslint)', () => {
          const result = runInTempGitRepo({
            packageJson: {
              name: 'test-repo',
              scripts: {
                'test:lint': 'echo "lint passed"',
              },
            },
            gitRepoTestArgs: ['--what', 'lint'],
          });

          // lint should pass (no jest config required)
          expect(result.exitCode).toBe(0);
          expect(result.stdout).not.toContain('config.ts not found');
        });
      },
    );
  });

  given('[case22] --timeout flag', () => {
    when(
      '[t0] `rhx git.repo.test --what lint --timeout 1` with slow command',
      () => {
        const result = useThen('it runs', async () =>
          runInTempGitRepo({
            packageJson: {
              name: 'test-repo',
              scripts: {
                'test:lint': 'sleep 5',
              },
            },
            gitRepoTestArgs: ['--what', 'lint', '--timeout', '1'],
          }),
        );

        then(
          "exit code is 2 (constraint): the slow suite is the caller's to fix",
          () => {
            expect(result.exitCode).toBe(2);
          },
        );

        then(
          'stdout says too slow, names the bound, and names the owner',
          () => {
            expect(result.stdout).toContain('woah, too slow');
            expect(result.stdout).toContain(
              'past the 1s bound set by --timeout',
            );
            expect(result.stdout).toContain(
              'this speed defect is yours to root cause and repair',
            );
            expect(result.stderr).toContain('woah, too slow');
          },
        );

        then('output matches snapshot', () => {
          expect(sanitizeOutput({ output: result.stdout })).toMatchSnapshot();
        });
      },
    );

    when(
      '[t1] `rhx git.repo.test --what lint --timeout 10` with fast command',
      () => {
        then('completes normally when under timeout', () => {
          const result = runInTempGitRepo({
            packageJson: {
              name: 'test-repo',
              scripts: {
                'test:lint': 'echo "fast lint"',
              },
            },
            gitRepoTestArgs: ['--what', 'lint', '--timeout', '10'],
          });

          expect(result.exitCode).toBe(0);
          // the bound shows only on a cut
          expect(result.stdout).not.toContain('bound');
          // the run is not cut: no cut status, no cut error, on either stream
          expect(result.stdout).not.toContain('⏱️ too slow');
          expect(result.stdout).not.toContain('ConstraintError');
          expect(result.stderr).not.toContain('too slow');
          expect(sanitizeOutput({ output: result.stdout })).toMatchSnapshot();
        });
      },
    );
  });

  given('[case23] --scope filtering with jest configs', () => {
    when('[t0] `rhx git.repo.test --what unit --scope cpsafe` is run', () => {
      // fixture: unit test file named cpsafe that matches scope
      const result = useThen('command executes', () =>
        runInTempGitRepo({
          eslintConfig: null,
          jestConfigs: ['unit'],
          testUnitScript: 'jest --config jest.unit.config.js',
          testFiles: [{ type: 'unit', name: 'cpsafe' }],
          symlinkNodeModules: true,
          gitRepoTestArgs: ['--what', 'unit', '--scope', 'cpsafe'],
        }),
      );

      then('stdout shows scope and matched files for unit tests', () => {
        expect(result.stdout).toContain('scope: path://cpsafe');
        expect(result.stdout).toContain('matched: 1 files');
      });

      then('stdout matches snapshot', () => {
        expect(sanitizeOutput({ output: result.stdout })).toMatchSnapshot();
      });

      then('stderr matches snapshot', () => {
        expect(sanitizeOutput({ output: result.stderr })).toMatchSnapshot();
      });
    });

    when('[t1] `rhx git.repo.test --what unit --scope other` is run', () => {
      // fixture: multiple unit test files, scope matches one
      const result = useThen('command executes', () =>
        runInTempGitRepo({
          eslintConfig: null,
          jestConfigs: ['unit'],
          testUnitScript: 'jest --config jest.unit.config.js',
          testFiles: [
            { type: 'unit', name: 'foo' },
            { type: 'unit', name: 'bar' },
            { type: 'unit', name: 'other' },
          ],
          symlinkNodeModules: true,
          gitRepoTestArgs: ['--what', 'unit', '--scope', 'other'],
        }),
      );

      then('stdout shows scope matches only one file', () => {
        expect(result.stdout).toContain('scope: path://other');
        expect(result.stdout).toContain('matched: 1 files');
      });

      then('stdout matches snapshot', () => {
        expect(sanitizeOutput({ output: result.stdout })).toMatchSnapshot();
      });

      then('stderr matches snapshot', () => {
        expect(sanitizeOutput({ output: result.stderr })).toMatchSnapshot();
      });
    });

    when('[t2] `rhx git.repo.test --what unit --scope xyz` is run', () => {
      // fixture: unit tests exist but none match scope
      const result = useThen('command executes', () =>
        runInTempGitRepo({
          eslintConfig: null,
          jestConfigs: ['unit'],
          testUnitScript: 'jest --config jest.unit.config.js',
          testFiles: [
            { type: 'unit', name: 'foo' },
            { type: 'unit', name: 'bar' },
          ],
          symlinkNodeModules: true,
          gitRepoTestArgs: ['--what', 'unit', '--scope', 'nonexistent-xyz'],
        }),
      );

      then('stdout shows scope matched 0 files', () => {
        expect(result.exitCode).toBe(2);
        expect(result.stdout).toContain('scope: path://nonexistent-xyz');
        expect(result.stdout).toContain('matched: 0 files');
      });

      then('stdout matches snapshot', () => {
        expect(sanitizeOutput({ output: result.stdout })).toMatchSnapshot();
      });

      then('stderr matches snapshot', () => {
        expect(sanitizeOutput({ output: result.stderr })).toMatchSnapshot();
      });
    });

    when(
      '[t3] unit config only matches unit test files, not integration files',
      () => {
        // fixture: both unit and integration files exist, but unit config only sees *.test.ts
        const result = useThen('command executes', () =>
          runInTempGitRepo({
            eslintConfig: null,
            jestConfigs: ['unit'],
            testUnitScript: 'jest --config jest.unit.config.js',
            testFiles: [
              { type: 'unit', name: 'myfeature' }, // myfeature.test.ts
              { type: 'integration', name: 'myfeature' }, // myfeature.integration.test.ts
              { type: 'integration', name: 'myfeature.extra' }, // myfeature.extra.integration.test.ts
            ],
            symlinkNodeModules: true,
            gitRepoTestArgs: ['--what', 'unit', '--scope', 'myfeature'],
          }),
        );

        then('unit config only matches unit test file', () => {
          expect(result.stdout).toContain('scope: path://myfeature');
          // should find only 1 file (myfeature.test.ts), not the integration files
          expect(result.stdout).toContain('matched: 1 files');
        });

        then('stdout matches snapshot', () => {
          expect(sanitizeOutput({ output: result.stdout })).toMatchSnapshot();
        });

        then('stderr matches snapshot', () => {
          expect(sanitizeOutput({ output: result.stderr })).toMatchSnapshot();
        });
      },
    );
  });

  given('[case24] URI format scope syntax (path://, name://)', () => {
    when(
      '[t0] `rhx git.repo.test --what unit --scope path://myfeature` is run',
      () => {
        const result = useThen('command executes', () =>
          runInTempGitRepo({
            eslintConfig: null,
            jestConfigs: ['unit'],
            testUnitScript: 'jest --config jest.unit.config.js',
            testFiles: [
              { type: 'unit', name: 'myfeature' },
              { type: 'unit', name: 'other' },
            ],
            symlinkNodeModules: true,
            gitRepoTestArgs: ['--what', 'unit', '--scope', 'path://myfeature'],
          }),
        );

        then('stdout shows scope with uri format', () => {
          expect(result.stdout).toContain('scope: path://myfeature');
          expect(result.stdout).toContain('matched: 1 files');
        });

        then('stdout matches snapshot', () => {
          expect(sanitizeOutput({ output: result.stdout })).toMatchSnapshot();
        });

        then('stderr matches snapshot', () => {
          expect(sanitizeOutput({ output: result.stderr })).toMatchSnapshot();
        });
      },
    );

    when(
      '[t1] `rhx git.repo.test --what unit --scope name://should` is run',
      () => {
        const result = useThen('command executes', () =>
          runInTempGitRepo({
            eslintConfig: null,
            jestConfigs: ['unit'],
            testUnitScript: 'jest --config jest.unit.config.js',
            testFiles: [{ type: 'unit', name: 'mytest' }],
            symlinkNodeModules: true,
            // --thorough bypasses changedSince (this verifies name:// scope feature, not changedSince)
            gitRepoTestArgs: [
              '--what',
              'unit',
              '--scope',
              'name://should',
              '--thorough',
            ],
          }),
        );

        then('stdout shows runtime note for name filter', () => {
          // name:// scope cannot be verified at plan time (jest --listTests does not support name filter)
          // so output shows all files with note that name filter applies at runtime
          expect(result.stdout).toContain('scope: name://should');
        });

        then('stdout matches snapshot', () => {
          expect(sanitizeOutput({ output: result.stdout })).toMatchSnapshot();
        });

        then('stderr matches snapshot', () => {
          expect(sanitizeOutput({ output: result.stderr })).toMatchSnapshot();
        });
      },
    );
  });

  // ######################################################################
  // plan mode respects --changedSince (only shows impacted tests)
  // ######################################################################
  given('[case25] plan mode with --changedSince', () => {
    /**
     * .what = verify skill respects --changedSince when no scope specified
     * .why = plan mode should only show tests impacted by changes since main
     */
    when('[t0] only one source file changed since main', () => {
      const result = useThen('skill is run in plan mode', () => {
        // provision temp repo from fixture (committed on main via git: true)
        const tempDir = genTempDir({
          slug: 'changed-since',
          clone:
            './src/domain.roles/mechanic/skills/git.repo.test/.test.assets/changedSince',
          git: true,
        });

        // ensure branch is named 'main' (git init may default to 'master' in some envs)
        runGitOrFail({ args: ['branch', '-M', 'main'], cwd: tempDir });

        // symlink node_modules manually (genTempDir symlink expects relative paths)
        fs.symlinkSync(
          path.join(repoRoot, 'node_modules'),
          path.join(tempDir, 'node_modules'),
        );

        // commit all files on main to establish git history
        // required for --changedSince=main to work
        runGitOrFail({ args: ['add', '.'], cwd: tempDir });
        runGitOrFail({ args: ['commit', '-m', 'initial'], cwd: tempDir });

        // create feature branch
        runGitOrFail({ args: ['checkout', '-b', 'feature'], cwd: tempDir });

        // modify ONLY moduleA.js (impacts only moduleA.test.js)
        fs.writeFileSync(
          path.join(tempDir, 'src/moduleA.js'),
          'module.exports = { a: 100 }; // changed',
        );
        runGitOrFail({ args: ['add', '.'], cwd: tempDir });
        runGitOrFail({
          args: ['commit', '-m', 'change moduleA'],
          cwd: tempDir,
        });

        // run skill in plan mode (no --scope, no --thorough)
        const skillResult = spawnSync(
          'bash',
          [scriptPath, '--what', 'unit', '--mode', 'plan'],
          { cwd: tempDir, encoding: 'utf-8' as const },
        );

        // extract matched file count from output
        const matchedLine = (skillResult.stdout ?? '')
          .split('\n')
          .find((l) => l.includes('matched:'));
        const matchedCount = matchedLine
          ? parseInt(matchedLine.match(/matched: (\d+)/)?.[1] ?? '0', 10)
          : 0;

        // extract file list from output
        const filesSection = (skillResult.stdout ?? '').includes('files');
        const fileLines = (skillResult.stdout ?? '')
          .split('\n')
          .filter((l) => l.includes('.test.js'));

        return {
          exitCode: asExitCode({ result: skillResult }),
          matchedCount,
          fileLines,
          stdout: skillResult.stdout ?? '',
        };
      });

      then('exit code is 0 (success)', () => {
        expect(result.exitCode).toBe(0);
      });

      then('matched count is 1 (only moduleA.test.js)', () => {
        expect(result.matchedCount).toBe(1);
      });

      then('output shows only the impacted test file', () => {
        expect(result.stdout).toContain('moduleA.test.js');
        expect(result.stdout).not.toContain('moduleB.test.js');
        expect(result.stdout).not.toContain('moduleC.test.js');
      });
    });
  });

  // ######################################################################
  // plan mode compares to origin/main (the split), NOT stale local main
  // ######################################################################
  given('[case26] plan mode ignores commits local main is behind on', () => {
    /**
     * .what = verify --changedSince targets origin/main (the true fork point),
     *         so a commit that merged to the trunk after this branch split —
     *         one a stale local main has not yet caught up on — is NOT mistaken
     *         for this branch own change
     * .why = clamps the regression where --changedSince=main diffs against a
     *        stale local main, whose earlier merge-base drags unrelated,
     *        already-merged suites into scope (proven: 7 vs 3 files, 576s vs 151s)
     */
    when(
      '[t0] local main is behind origin/main by an unrelated moduleB commit',
      () => {
        const result = useThen('skill is run in plan mode', () => {
          // provision temp repo from fixture, committed on main (fork point C0)
          const tempDir = genTempDir({
            slug: 'changed-since-behind',
            clone:
              './src/domain.roles/mechanic/skills/git.repo.test/.test.assets/changedSince',
            git: true,
          });

          const gitInDir = (gitArgs: string[]) =>
            runGitOrFail({ args: gitArgs, cwd: tempDir });
          const revParse = (ref: string) =>
            String(
              spawnSync('git', ['rev-parse', ref], { cwd: tempDir }).stdout,
            ).trim();

          // ensure the base branch is named 'main'
          gitInDir(['branch', '-M', 'main']);

          // symlink node_modules (required for jest --listTests)
          fs.symlinkSync(
            path.join(repoRoot, 'node_modules'),
            path.join(tempDir, 'node_modules'),
          );

          // C0: the fork point — all modules committed on main
          gitInDir(['add', '.']);
          gitInDir(['commit', '-m', 'C0 initial']);
          const forkPoint = revParse('HEAD');

          // C1: a trunk commit that changes moduleB, merged AFTER the fork point.
          // stands in for work that landed on the trunk (e.g. a large feature
          // merge) that a stale local main has not yet pulled.
          fs.writeFileSync(
            path.join(tempDir, 'src/moduleB.js'),
            'module.exports = { b: 200 }; // trunk change, post-split',
          );
          gitInDir(['add', '.']);
          gitInDir(['commit', '-m', 'C1 trunk changes moduleB']);
          const trunkTip = revParse('HEAD');

          // origin/main = C1 (the up-to-date trunk this branch split from)
          gitInDir(['update-ref', 'refs/remotes/origin/main', trunkTip]);

          // this branch splits from the up-to-date trunk (C1), changes only moduleA
          gitInDir(['checkout', '-b', 'feature']);
          fs.writeFileSync(
            path.join(tempDir, 'src/moduleA.js'),
            'module.exports = { a: 100 }; // this branch changes moduleA',
          );
          gitInDir(['add', '.']);
          gitInDir(['commit', '-m', 'F1 feature changes moduleA']);

          // simulate the drift: rewind local main to the fork point (C0), so it
          // is BEHIND origin/main by the moduleB trunk commit. a
          // --changedSince=main run would mis-diff against C0 and catch moduleB.
          gitInDir(['branch', '-f', 'main', forkPoint]);

          // run skill in plan mode (no --scope, no --thorough)
          const skillResult = spawnSync(
            'bash',
            [scriptPath, '--what', 'unit', '--mode', 'plan'],
            { cwd: tempDir, encoding: 'utf-8' as const },
          );

          const matchedLine = (skillResult.stdout ?? '')
            .split('\n')
            .find((l) => l.includes('matched:'));
          const matchedCount = matchedLine
            ? parseInt(matchedLine.match(/matched: (\d+)/)?.[1] ?? '0', 10)
            : 0;

          return {
            exitCode: asExitCode({ result: skillResult }),
            matchedCount,
            stdout: skillResult.stdout ?? '',
            stderr: skillResult.stderr ?? '',
          };
        });

        then('exit code is 0 (success)', () => {
          expect(result.exitCode).toBe(0);
        });

        then('matched count is 1 — only this branch own change', () => {
          expect(result.matchedCount).toBe(1);
        });

        then('output shows moduleA.test.js (this branch change)', () => {
          expect(result.stdout).toContain('moduleA.test.js');
        });

        then('output does NOT show moduleB.test.js (the behind-commit)', () => {
          // the regression clamp: a revert to --changedSince=main would diff
          // against stale local main and pull moduleB.test.js back into scope
          expect(result.stdout).not.toContain('moduleB.test.js');
        });

        then('stdout matches snapshot (temp paths + times masked)', () => {
          expect(sanitizeOutput({ output: result.stdout })).toMatchSnapshot();
        });

        then('stderr matches snapshot (empty on this success path)', () => {
          // pin stderr too, so a stray warn or debug line cannot slip in unseen
          // (rule.require.contract-snapshot-exhaustiveness)
          expect(sanitizeOutput({ output: result.stderr })).toMatchSnapshot();
        });
      },
    );
  });
});
