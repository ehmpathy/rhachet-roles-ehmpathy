import { spawnSync } from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { genTempDir, given, then, when } from 'test-fns';

const SKILL_PATH = path.join(__dirname, 'declapract.upgrade.sh');
const TEMPLATES_DIR = path.join(__dirname, 'declapract.upgrade', 'templates');

/**
 * .what = write a file, with its parent dirs
 */
const writeFile = (input: { filePath: string; content: string }): void => {
  fs.mkdirSync(path.dirname(input.filePath), { recursive: true });
  fs.writeFileSync(input.filePath, input.content);
};

/**
 * .what = a fake `rhx` on PATH that scripts the route bind read and write
 * .why = reach each bind path of init with no real route bind
 *
 * .mock = `rhx route.bind.get` and `rhx route.bind.set`
 * .why = a real bind cannot be made to fault on cue, and each init branch (bound, unbound, unknown shape, fault) needs a cue
 * .real = case27 below runs the real `rhx route.bind.get` and asserts the shapes `init` parses; the guard suite drives the real bhrain engine
 */
const createFakeRhx = (input: {
  bindGetLine: string;
  bindSetExit: number;
}): string => {
  const binDir = genTempDir({ slug: 'declapract-fake-rhx' });
  writeFile({
    filePath: path.join(binDir, 'rhx'),
    content: [
      '#!/usr/bin/env bash',
      'if [[ "$1" == "route.bind.get" ]]; then',
      `  echo "${input.bindGetLine}"`,
      '  exit 0',
      'fi',
      'if [[ "$1" == "route.bind.set" ]]; then',
      `  if [[ ${input.bindSetExit} -ne 0 ]]; then echo "simulated route.bind.set fault" >&2; fi`,
      `  exit ${input.bindSetExit}`,
      'fi',
      'exit 0',
      '',
    ].join('\n'),
  });
  fs.chmodSync(path.join(binDir, 'rhx'), 0o755);
  return binDir;
};

/**
 * .what = mask a temp dir out of skill output, for a stable snapshot
 * .why = bash reports the resolved path, while genTempDir returns a symlink
 */
const asOutputMasked = (input: { output: string; tempDir: string }): string =>
  input.output
    .replaceAll(fs.realpathSync(input.tempDir), '<tempdir>')
    .replaceAll(input.tempDir, '<tempdir>');

/**
 * .what = create a temp directory with git repo
 */
const createTempRepo = (options: { hasDeclapractConfig: boolean }): string => {
  // git repo with a 'began' commit, so HEAD exists
  const tempDir = genTempDir({ slug: 'declapract-upgrade', git: true });

  // create declapract.use.yml if requested
  if (options.hasDeclapractConfig) {
    fs.writeFileSync(
      path.join(tempDir, 'declapract.use.yml'),
      'declared:\n  - package: declapract-typescript-ehmpathy\n',
    );
  }

  return tempDir;
};

/**
 * .what = run the declapract.upgrade skill with subcommand
 */
const runSkill = (options: {
  cwd: string;
  subcommand?: string;
  args?: string[];
  env?: Record<string, string>;
}): { stdout: string; stderr: string; status: number | null } => {
  const allArgs = options.subcommand
    ? [options.subcommand, ...(options.args ?? [])]
    : (options.args ?? []);

  const result = spawnSync('bash', [SKILL_PATH, ...allArgs], {
    cwd: options.cwd,
    encoding: 'utf-8',
    env: {
      ...process.env,
      SKIP_ROUTE_BIND: '1', // skip route.bind.set (no rhachet in temp dir)
      SKIP_PNPM_CHECK: '1', // skip pnpm check (CI may not have pnpm in PATH)
      ...options.env,
    },
  });

  return {
    stdout: result.stdout ?? '',
    stderr: result.stderr ?? '',
    status: result.status,
  };
};

describe('declapract.upgrade', () => {
  given('[case1] init: repo with declapract.use.yml', () => {
    const tempDir = createTempRepo({ hasDeclapractConfig: true });

    afterAll(() => {
      fs.rmSync(tempDir, { recursive: true, force: true });
    });

    when('[t0] init subcommand is invoked', () => {
      then('route directory is created with stones and guards (no .sh)', () => {
        const result = runSkill({ cwd: tempDir, subcommand: 'init' });

        // check exit code
        expect(result.status).toEqual(0);

        // check stdout contains turtle vibes
        expect(result.stdout).toContain('🐢 radical!');
        expect(result.stdout).toContain('🐚 declapract.upgrade init');
        expect(result.stdout).toContain('🥥 hang ten!');

        // snapshot stdout for aesthetic verification (redact date and branch for stability)
        const stdoutStable = result.stdout
          .replace(
            /v\d{4}_\d{2}_\d{2}\.declapract\.upgrade/g,
            'v$DATE.declapract.upgrade',
          )
          .replace(/branch (main|master)/g, 'branch $BRANCH');
        expect(stdoutStable).toMatchSnapshot();

        // check route directory exists
        const routeDirs = fs.readdirSync(path.join(tempDir, '.route'));
        expect(routeDirs.length).toBeGreaterThan(0);
        const routeDir = routeDirs.find((d) =>
          d.includes('declapract.upgrade'),
        );
        expect(routeDir).toBeDefined();

        const routePath = path.join(tempDir, '.route', routeDir!);

        // check all files exist
        const files = fs.readdirSync(routePath);

        // stones and guards should exist
        expect(files).toContain('1.upgrade.invoke.stone');
        expect(files).toContain('1.upgrade.invoke.guard');
        expect(files).toContain('2.detect.hazards.stone');
        expect(files).toContain('2.detect.hazards.guard');
        expect(files).toContain('3.0.address.review.markers.stone');
        expect(files).toContain('3.0.address.review.markers.guard');
        expect(files).toContain('3.1.repair.test.defects.stone');
        expect(files).toContain('3.1.repair.test.defects.guard');
        expect(files).toContain('3.2.reflect.test.defects.stone');
        expect(files).toContain('3.2.reflect.test.defects.guard');
        expect(files).toContain('3.3.repair.cicd.defects.stone');
        expect(files).toContain('3.3.repair.cicd.defects.guard');
        expect(files).toContain('3.4.reflect.cicd.defects.stone');
        expect(files).toContain('3.4.reflect.cicd.defects.guard');

        // NO .sh files should exist (key change!)
        const shFiles = files.filter((f) => f.endsWith('.sh'));
        expect(shFiles).toHaveLength(0);

        // the markers judge gates both the 3.0 stone and the route's end
        const markersJudge = '- $rhx declapract.upgrade markers';
        expect(
          fs.readFileSync(
            path.join(routePath, '3.0.address.review.markers.guard'),
            'utf-8',
          ),
        ).toContain(markersJudge);
        expect(
          fs.readFileSync(
            path.join(routePath, '3.4.reflect.cicd.defects.guard'),
            'utf-8',
          ),
        ).toContain(markersJudge);
      });
    });
  });

  given('[case2] init: repo without declapract.use.yml', () => {
    const tempDir = createTempRepo({ hasDeclapractConfig: false });

    afterAll(() => {
      fs.rmSync(tempDir, { recursive: true, force: true });
    });

    when('[t0] init subcommand is invoked', () => {
      then('exits with code 2 and shows error', () => {
        const result = runSkill({ cwd: tempDir, subcommand: 'init' });

        expect(result.status).toEqual(2);
        expect(result.stdout).toContain('not a declapract repo');
      });
    });
  });

  given('[case3] exec: repo with declapract.use.yml', () => {
    const tempDir = createTempRepo({ hasDeclapractConfig: true });

    afterAll(() => {
      fs.rmSync(tempDir, { recursive: true, force: true });
    });

    when(
      '[t0] exec subcommand is invoked (skip actual upgrade via env)',
      () => {
        then('starts upgrade flow', () => {
          // note: actual upgrade would fail in test env (no fnm, no declapract)
          // we just verify prereq checks pass and output starts
          const result = runSkill({
            cwd: tempDir,
            subcommand: 'exec',
            env: {
              SKIP_PNPM_CHECK: '1',
            },
          });

          // should see upgrade start message (will fail at fnm use)
          expect(result.stdout).toContain('upgrade time');
        });
      },
    );
  });

  given('[case4] exec: repo without declapract.use.yml', () => {
    const tempDir = createTempRepo({ hasDeclapractConfig: false });

    afterAll(() => {
      fs.rmSync(tempDir, { recursive: true, force: true });
    });

    when('[t0] exec subcommand is invoked', () => {
      then('exits with code 2 and shows error', () => {
        const result = runSkill({ cwd: tempDir, subcommand: 'exec' });

        expect(result.status).toEqual(2);
        expect(result.stdout).toContain('not a declapract repo');
      });
    });
  });

  given('[case5] exec: pnpm not on PATH', () => {
    const tempDir = createTempRepo({ hasDeclapractConfig: true });

    afterAll(() => {
      fs.rmSync(tempDir, { recursive: true, force: true });
    });

    when('[t0] exec subcommand is invoked without pnpm', () => {
      then('exits with code 2 and shows error', () => {
        // remove pnpm from PATH by set empty PATH with only essential binaries
        const result = runSkill({
          cwd: tempDir,
          subcommand: 'exec',
          env: {
            PATH: '/usr/bin:/bin', // minimal PATH without pnpm
            SKIP_PNPM_CHECK: '', // ensure pnpm check runs for this test
          },
        });

        expect(result.status).toEqual(2);
        expect(result.stdout).toContain('pnpm not found');
      });
    });
  });

  given('[case6] init: route already exists (idempotency)', () => {
    const tempDir = createTempRepo({ hasDeclapractConfig: true });

    afterAll(() => {
      fs.rmSync(tempDir, { recursive: true, force: true });
    });

    when('[t0] init subcommand is invoked twice', () => {
      then('findsert semantics - no duplicate, same route reused', () => {
        // first invocation
        const result1 = runSkill({ cwd: tempDir, subcommand: 'init' });
        expect(result1.status).toEqual(0);

        // count routes before second invocation
        const routesBefore = fs.readdirSync(path.join(tempDir, '.route'));

        // second invocation
        const result2 = runSkill({ cwd: tempDir, subcommand: 'init' });
        expect(result2.status).toEqual(0);

        // count routes after second invocation
        const routesAfter = fs.readdirSync(path.join(tempDir, '.route'));

        // same number of routes (no duplicate created)
        expect(routesAfter.length).toEqual(routesBefore.length);
      });
    });
  });

  given('[case7] exec: works standalone (no init required)', () => {
    const tempDir = createTempRepo({ hasDeclapractConfig: true });

    afterAll(() => {
      fs.rmSync(tempDir, { recursive: true, force: true });
    });

    when('[t0] exec subcommand is invoked without prior init', () => {
      then('upgrade starts without route', () => {
        // verify no .route exists
        expect(fs.existsSync(path.join(tempDir, '.route'))).toBe(false);

        // invoke exec
        const result = runSkill({
          cwd: tempDir,
          subcommand: 'exec',
          env: {
            SKIP_PNPM_CHECK: '1',
          },
        });

        // should start upgrade (will fail at fnm, but that's ok)
        expect(result.stdout).toContain('upgrade time');

        // route should still not exist (exec doesn't create route)
        expect(fs.existsSync(path.join(tempDir, '.route'))).toBe(false);
      });
    });
  });

  given('[case8] invalid subcommand', () => {
    const tempDir = createTempRepo({ hasDeclapractConfig: true });

    afterAll(() => {
      fs.rmSync(tempDir, { recursive: true, force: true });
    });

    when('[t0] invalid subcommand is provided', () => {
      then('exits with code 1 and shows error', () => {
        const result = runSkill({ cwd: tempDir, subcommand: 'foo' });

        expect(result.status).toEqual(1);
        expect(result.stdout).toContain('unknown subcommand');
        expect(result.stdout).toContain('foo');
        expect(result.stdout).toMatchSnapshot();
      });
    });
  });

  given('[case9] no subcommand provided', () => {
    const tempDir = createTempRepo({ hasDeclapractConfig: true });

    afterAll(() => {
      fs.rmSync(tempDir, { recursive: true, force: true });
    });

    when('[t0] no subcommand is provided', () => {
      then('exits with code 1 and shows usage', () => {
        const result = runSkill({ cwd: tempDir });

        expect(result.status).toEqual(1);
        expect(result.stdout).toContain('no subcommand specified');
        expect(result.stdout).toContain('init, exec');
        expect(result.stdout).toMatchSnapshot();
      });
    });
  });

  given('[case16] --help', () => {
    const tempDir = createTempRepo({ hasDeclapractConfig: true });

    afterAll(() => {
      fs.rmSync(tempDir, { recursive: true, force: true });
    });

    when('[t0] --help is invoked', () => {
      then('names every subcommand, the refresh, and the markers exit', () => {
        const result = runSkill({ cwd: tempDir, args: ['--help'] });

        expect(result.status).toEqual(0);
        expect(result.stdout).toContain('refresh that route in place');
        expect(result.stdout).toContain(
          'markers  list each @declapract:review marker left in source; exit 2 while any stands',
        );
        expect(result.stdout).toMatchSnapshot();
      });
    });
  });

  given(
    '[case10] markers: the clamp — red with a marker, green once fixed',
    () => {
      const tempDir = createTempRepo({ hasDeclapractConfig: true });
      const markedFile = path.join(tempDir, 'src', 'logic', 'getQuote.ts');

      beforeAll(() => {
        writeFile({
          filePath: markedFile,
          content: [
            'export const getQuote = () => {',
            '  // @declapract:review: Stage.DEVELOPMENT is axis-ambiguous — pick by hand, then delete this marker',
            "  return { stage: 'dev' };",
            '};',
            '',
          ].join('\n'),
        });
      });

      afterAll(() => {
        fs.rmSync(tempDir, { recursive: true, force: true });
      });

      when('[t0] a marker stands in an untracked source file', () => {
        then(
          'exits 2 and names the file, the line, and the marker — red',
          () => {
            const result = runSkill({ cwd: tempDir, subcommand: 'markers' });

            expect(result.status).toEqual(2);
            expect(result.stdout).toContain('passed: false');
            expect(result.stdout).toContain(
              'reason: 1 @declapract:review marker stands — fix or remove each, then re-run',
            );
            expect(result.stdout).toContain('src/logic/getQuote.ts:2');
            expect(result.stdout).toContain(
              '// @declapract:review: Stage.DEVELOPMENT is axis-ambiguous',
            );

            // the guard reads the verdict via bhrain's grammar (asGuardJudgeVerdictMarks):
            // the first unanchored `passed:` and `reason:` match
            expect(result.stdout.match(/passed:\s*(true|false)/i)?.[1]).toEqual(
              'false',
            );
            expect(result.stdout.match(/reason:\s*(.+)/i)?.[1]?.trim()).toEqual(
              '1 @declapract:review marker stands — fix or remove each, then re-run',
            );

            // the guard reads the first `passed:` and `reason:`; they must lead
            expect(result.stdout.indexOf('passed:')).toBeLessThan(
              result.stdout.indexOf('@declapract:review: Stage'),
            );

            // the reason never contains bhrain's branch joiner
            expect(result.stdout).not.toContain(', after ');

            // a refusal goes to stderr too
            expect(result.stderr).toContain('passed: false');

            expect(result.stdout).toMatchSnapshot();
          },
        );
      });

      when('[t1] the marker line is fixed and deleted', () => {
        then('exits 0 and reports none — green', () => {
          writeFile({
            filePath: markedFile,
            content: [
              'export const getQuote = () => {',
              "  return { stage: 'prep' };",
              '};',
              '',
            ].join('\n'),
          });

          const result = runSkill({ cwd: tempDir, subcommand: 'markers' });

          expect(result.status).toEqual(0);
          expect(result.stdout.match(/passed:\s*(true|false)/i)?.[1]).toEqual(
            'true',
          );
          expect(result.stdout).toContain(
            'reason: no @declapract:review markers stand',
          );
          expect(result.stdout).toMatchSnapshot();
        });
      });
    },
  );

  given('[case11] markers: every emit shape is detected', () => {
    const tempDir = createTempRepo({ hasDeclapractConfig: true });

    beforeAll(() => {
      writeFile({
        filePath: path.join(tempDir, 'serverless.yml'),
        content: [
          'provider:',
          '  # @declapract:review — provider `timeout:` is not the 60s default',
          '  timeout: 30',
          '',
        ].join('\n'),
      });
      writeFile({
        filePath: path.join(tempDir, 'src', 'handler.ts'),
        content: [
          '/**',
          ' * @declapract:review — auto-migrated to genLambdaEndpoint; verify by hand',
          ' */',
          'export const handler = () => null;',
          '/* @declapract:review: block comment form */',
          '/** @declapract:review: one-line jsdoc form */',
          '',
        ].join('\n'),
      });
      writeFile({
        filePath: path.join(tempDir, 'config', 'prep.json'),
        content: [
          '{',
          '  "@declapract:review": "unmigrated param paths: /a/b",',
          '  "region": "us-east-1"',
          '}',
          '',
        ].join('\n'),
      });
    });

    afterAll(() => {
      fs.rmSync(tempDir, { recursive: true, force: true });
    });

    when('[t0] markers is invoked', () => {
      then(
        'each of yaml #, jsdoc *, block /*, one-line /**, and json key counts',
        () => {
          const result = runSkill({ cwd: tempDir, subcommand: 'markers' });

          expect(result.status).toEqual(2);
          expect(result.stdout).toContain(
            'reason: 5 @declapract:review markers stand',
          );
          expect(result.stdout).toContain('serverless.yml:2');
          expect(result.stdout).toContain('src/handler.ts:2');
          expect(result.stdout).toContain('src/handler.ts:5');
          expect(result.stdout).toContain('src/handler.ts:6');
          expect(result.stdout).toContain('config/prep.json:2');
          expect(result.stdout).toMatchSnapshot();
        },
      );
    });
  });

  given('[case12] markers: a mention is never a marker', () => {
    const tempDir = createTempRepo({ hasDeclapractConfig: true });

    beforeAll(() => {
      // quoted in a route yield
      writeFile({
        filePath: path.join(
          tempDir,
          '.route',
          'v2026_01_01.declapract.upgrade',
          '2.detect.hazards.yield.md',
        ),
        content: '// @declapract:review: quoted by the hazard scan\n',
      });
      writeFile({
        filePath: path.join(tempDir, '.behavior', 'v1', 'notes.stone'),
        content: '# @declapract:review — quoted in a behavior route\n',
      });
      // quoted in a nested package's route yield
      writeFile({
        filePath: path.join(
          tempDir,
          'packages',
          'svc',
          '.route',
          'v2026_01_01.declapract.upgrade',
          '3.0.address.review.markers.stone',
        ),
        content: '// @declapract:review: quoted in a nested route\n',
      });
      // quoted in a role brief under .agent/
      writeFile({
        filePath: path.join(
          tempDir,
          '.agent',
          'repo=.this',
          'role=any',
          'skills',
          'quote.sh',
        ),
        content: '# @declapract:review: quoted in a role skill\n',
      });
      // inside a string
      writeFile({
        filePath: path.join(tempDir, 'src', 'fixture.test.ts'),
        content: "const line = '// @declapract:review: a fixture';\n",
      });
      // in a gitignored file
      writeFile({
        filePath: path.join(tempDir, '.gitignore'),
        content: 'dist/\n',
      });
      writeFile({
        filePath: path.join(tempDir, 'dist', 'getQuote.js'),
        content: '// @declapract:review: a build copy\n',
      });
      // in a markdown doc
      writeFile({
        filePath: path.join(tempDir, 'readme.md'),
        content: '# @declapract:review — what the marker means\n',
      });
    });

    afterAll(() => {
      fs.rmSync(tempDir, { recursive: true, force: true });
    });

    when('[t0] markers is invoked', () => {
      then('exits 0: none of the mentions count', () => {
        const result = runSkill({ cwd: tempDir, subcommand: 'markers' });

        expect(result.stdout).toContain('passed: true');
        expect(result.status).toEqual(0);
        expect(result.stdout).toMatchSnapshot();
      });
    });
  });

  given('[case28] markers: a marker in a hidden dir counts', () => {
    const tempDir = createTempRepo({ hasDeclapractConfig: true });
    const huskyFile = path.join(tempDir, '.husky', 'pre-commit');
    const testHelperFile = path.join(tempDir, 'src', '.test', 'getHelper.ts');
    const workflowFile = path.join(tempDir, '.github', 'workflows', 'test.yml');

    beforeAll(() => {
      writeFile({
        filePath: huskyFile,
        content: [
          '#!/bin/sh',
          '# @declapract:review — hook was auto-migrated; verify by hand',
          'npm run test',
          '',
        ].join('\n'),
      });
      writeFile({
        filePath: testHelperFile,
        content: [
          '// @declapract:review: helper was auto-migrated',
          'export const getHelper = () => null;',
          '',
        ].join('\n'),
      });
      writeFile({
        filePath: workflowFile,
        content: [
          'jobs:',
          '  # @declapract:review — runner image changed',
          '  test:',
          '    runs-on: ubuntu-24.04',
          '',
        ].join('\n'),
      });

      // dirs that never count: deps, even where gitignore does not name them
      writeFile({
        filePath: path.join(tempDir, 'node_modules', 'pkg', 'index.js'),
        content: '// @declapract:review: a dependency copy\n',
      });
    });

    afterAll(() => {
      fs.rmSync(tempDir, { recursive: true, force: true });
    });

    when('[t0] markers is invoked', () => {
      then(
        'each marker under .husky/, src/.test/, and .github/ counts, and node_modules does not',
        () => {
          const result = runSkill({ cwd: tempDir, subcommand: 'markers' });

          expect(result.status).toEqual(2);
          expect(result.stdout).toContain(
            'reason: 3 @declapract:review markers stand',
          );
          expect(result.stdout).toContain('.husky/pre-commit:2');
          expect(result.stdout).toContain('src/.test/getHelper.ts:1');
          expect(result.stdout).toContain('.github/workflows/test.yml:2');
          expect(result.stdout).not.toContain('node_modules');
          expect(result.stdout).toMatchSnapshot();
        },
      );
    });

    when('[t1] the hidden markers are fixed and deleted', () => {
      then('exits 0 — green', () => {
        writeFile({
          filePath: huskyFile,
          content: '#!/bin/sh\nnpm run test\n',
        });
        writeFile({
          filePath: testHelperFile,
          content: 'export const getHelper = () => null;\n',
        });
        writeFile({
          filePath: workflowFile,
          content: 'jobs:\n  test:\n    runs-on: ubuntu-24.04\n',
        });

        const result = runSkill({ cwd: tempDir, subcommand: 'markers' });

        expect(result.status).toEqual(0);
        expect(result.stdout).toContain('passed: true');
      });
    });
  });

  given('[case13] markers: outside a git repo', () => {
    // .note = not genTempDir: its path is a symlink under this repo's .temp/,
    //         and this case needs a dir that no git repo contains
    const tempDir = fs.mkdtempSync(
      path.join(os.tmpdir(), 'declapract-upgrade-nogit-'),
    );

    afterAll(() => {
      fs.rmSync(tempDir, { recursive: true, force: true });
    });

    when('[t0] markers is invoked', () => {
      then('exits 2 with a ConstraintError that names the fix', () => {
        const result = runSkill({
          cwd: tempDir,
          subcommand: 'markers',
          env: { GIT_CEILING_DIRECTORIES: os.tmpdir() },
        });

        expect(result.status).toEqual(2);
        expect(result.stdout).toContain('✋ ConstraintError: not a git repo');
        expect(result.stdout).toContain('rhx declapract.upgrade markers');
        expect(result.stderr).toContain('ConstraintError');
        expect(
          asOutputMasked({ output: result.stdout, tempDir }),
        ).toMatchSnapshot();
      });
    });
  });

  given('[case17] markers: git grep itself fails', () => {
    const tempDir = createTempRepo({ hasDeclapractConfig: true });

    /**
     * .mock = git, on `grep` only
     * .why = a real `git grep` cannot be made to fault on cue
     * .real = every other git call reaches the real git; case1 of the guard suite runs the real scan
     */
    const fakeBinDir = genTempDir({ slug: 'declapract-fake-git' });
    const gitReal = spawnSync('bash', ['-c', 'command -v git'], {
      encoding: 'utf-8',
    }).stdout.trim();
    writeFile({
      filePath: path.join(fakeBinDir, 'git'),
      content: [
        '#!/usr/bin/env bash',
        'for arg in "$@"; do',
        '  if [[ "$arg" == "grep" ]]; then',
        '    echo "fatal: simulated grep fault" >&2',
        '    exit 128',
        '  fi',
        'done',
        `exec "${gitReal}" "$@"`,
        '',
      ].join('\n'),
    });
    fs.chmodSync(path.join(fakeBinDir, 'git'), 0o755);

    afterAll(() => {
      fs.rmSync(tempDir, { recursive: true, force: true });
      fs.rmSync(fakeBinDir, { recursive: true, force: true });
    });

    when('[t0] markers is invoked', () => {
      then('exits 1 with a MalfunctionError, never a pass', () => {
        const result = runSkill({
          cwd: tempDir,
          subcommand: 'markers',
          env: { PATH: `${fakeBinDir}:${process.env.PATH}` },
        });

        expect(result.status).toEqual(1);
        expect(result.stdout).toContain(
          '💥 MalfunctionError: git grep failed (exit 128)',
        );
        expect(result.stdout).not.toContain('passed: true');
        expect(result.stdout).toContain('fix: ask your sponsor to inspect');
        expect(result.stderr).toContain('MalfunctionError');
        expect(
          asOutputMasked({ output: result.stdout, tempDir }),
        ).toMatchSnapshot();
      });
    });
  });

  given('[case27] the real `rhx route.bind.get`, as init reads it', () => {
    when('[t0] the real bind read runs in this repo', () => {
      then('its stdout opens with a shape init parses', () => {
        const repoRoot = path.join(__dirname, '..', '..', '..', '..');
        const result = spawnSync(
          path.join(repoRoot, 'node_modules', '.bin', 'rhx'),
          ['route.bind.get'],
          { cwd: repoRoot, encoding: 'utf-8' },
        );

        expect(result.status).toEqual(0);
        expect(result.stdout).toMatch(/^(bound to: |not bound)/m);
      });
    });
  });

  given('[case26] markers: git cannot read the repo root', () => {
    const tempDir = createTempRepo({ hasDeclapractConfig: true });

    /**
     * .mock = git, on `rev-parse --show-toplevel` only
     * .why = a real git cannot be made to answer `--is-inside-work-tree` and then fail the toplevel read
     * .real = every other git call reaches the real git; the plain `markers` cases above and case1 of the guard suite run the real scan
     */
    const fakeBinDir = genTempDir({ slug: 'declapract-fake-git-root' });
    const gitReal = spawnSync('bash', ['-c', 'command -v git'], {
      encoding: 'utf-8',
    }).stdout.trim();
    writeFile({
      filePath: path.join(fakeBinDir, 'git'),
      content: [
        '#!/usr/bin/env bash',
        'for arg in "$@"; do',
        '  if [[ "$arg" == "--show-toplevel" ]]; then',
        '    echo "fatal: simulated toplevel fault" >&2',
        '    exit 128',
        '  fi',
        'done',
        `exec "${gitReal}" "$@"`,
        '',
      ].join('\n'),
    });
    fs.chmodSync(path.join(fakeBinDir, 'git'), 0o755);

    afterAll(() => {
      fs.rmSync(tempDir, { recursive: true, force: true });
      fs.rmSync(fakeBinDir, { recursive: true, force: true });
    });

    when('[t0] markers is invoked', () => {
      then('exits 1 with a MalfunctionError, never a pass', () => {
        const result = runSkill({
          cwd: tempDir,
          subcommand: 'markers',
          env: { PATH: `${fakeBinDir}:${process.env.PATH}` },
        });

        expect(result.status).toEqual(1);
        expect(result.stdout).toContain(
          '💥 MalfunctionError: could not read the repo root',
        );
        expect(result.stdout).not.toContain('passed: true');
        expect(result.stderr).toContain('MalfunctionError');
        expect(
          asOutputMasked({ output: result.stdout, tempDir }),
        ).toMatchSnapshot();
      });
    });
  });

  given('[case19] markers: git is absent from PATH', () => {
    const tempDir = createTempRepo({ hasDeclapractConfig: true });

    // a PATH with only the tools the skill needs before its git check
    const binDir = genTempDir({ slug: 'declapract-no-git-bin' });
    ['bash', 'dirname', 'cat'].forEach((tool) => {
      const toolReal = spawnSync('bash', ['-c', `command -v ${tool}`], {
        encoding: 'utf-8',
      }).stdout.trim();
      fs.symlinkSync(toolReal, path.join(binDir, tool));
    });

    afterAll(() => {
      fs.rmSync(tempDir, { recursive: true, force: true });
      fs.rmSync(binDir, { recursive: true, force: true });
    });

    when('[t0] markers is invoked', () => {
      then('exits 1 with a MalfunctionError that names the fix', () => {
        const result = runSkill({
          cwd: tempDir,
          subcommand: 'markers',
          env: { PATH: binDir },
        });

        expect(result.status).toEqual(1);
        expect(result.stdout).toContain(
          '💥 MalfunctionError: git not found on PATH',
        );
        expect(result.stdout).toContain('fix: install git');
        expect(result.stdout).not.toContain('passed: true');
        expect(result.stderr).toContain('MalfunctionError');
        expect(result.stdout).toMatchSnapshot();
      });
    });
  });

  given('[case14] init: branch bound to an older upgrade route', () => {
    const tempDir = createTempRepo({ hasDeclapractConfig: true });
    const boundRoute = '.route/v2025_11_25.declapract.upgrade';
    const boundRoutePath = path.join(tempDir, boundRoute);
    const fakeBinDir = createFakeRhx({
      bindGetLine: `bound to: ${boundRoute}`,
      bindSetExit: 0,
    });

    beforeAll(() => {
      // the older template: every file but 3.0, and a 3.4 guard with no markers judge
      fs.mkdirSync(boundRoutePath, { recursive: true });
      fs.readdirSync(TEMPLATES_DIR)
        .filter((name) => !name.startsWith('3.0.'))
        .forEach((name) =>
          fs.copyFileSync(
            path.join(TEMPLATES_DIR, name),
            path.join(boundRoutePath, name),
          ),
        );
      writeFile({
        filePath: path.join(boundRoutePath, '3.4.reflect.cicd.defects.guard'),
        content:
          'judges:\n  - $rhx route.stone.judge --mechanism approved? --stone $stone --route $route\n',
      });
    });

    afterAll(() => {
      fs.rmSync(tempDir, { recursive: true, force: true });
      fs.rmSync(fakeBinDir, { recursive: true, force: true });
    });

    when('[t0] init is re-run', () => {
      then('refreshes the bound route in place, no second route', () => {
        const result = runSkill({
          cwd: tempDir,
          subcommand: 'init',
          env: {
            SKIP_ROUTE_BIND: '',
            PATH: `${fakeBinDir}:${process.env.PATH}`,
          },
        });

        expect(result.status).toEqual(0);

        // no second route
        expect(fs.readdirSync(path.join(tempDir, '.route'))).toEqual([
          'v2025_11_25.declapract.upgrade',
        ]);

        // the new stone landed in the bound route
        const files = fs.readdirSync(boundRoutePath);
        expect(files).toContain('3.0.address.review.markers.stone');
        expect(files).toContain('3.0.address.review.markers.guard');
        expect(
          fs.readFileSync(
            path.join(boundRoutePath, '3.4.reflect.cicd.defects.guard'),
            'utf-8',
          ),
        ).toContain('- $rhx declapract.upgrade markers');

        // each file is named by its fate
        expect(result.stdout).toContain(
          'bound: this branch, so refreshed in place',
        );
        expect(result.stdout).toContain(
          'unchanged: 11 other stones and guards',
        );
        expect(result.stdout).toMatchSnapshot();
      });
    });

    when('[t1] init is re-run again, with no template change', () => {
      then('reports every file unchanged and adds none', () => {
        const result = runSkill({
          cwd: tempDir,
          subcommand: 'init',
          env: {
            SKIP_ROUTE_BIND: '',
            PATH: `${fakeBinDir}:${process.env.PATH}`,
          },
        });

        expect(result.status).toEqual(0);
        expect(result.stdout).toContain('unchanged: all 14 stones and guards');
        expect(result.stdout).not.toContain('other stones');
        expect(fs.readdirSync(path.join(tempDir, '.route'))).toEqual([
          'v2025_11_25.declapract.upgrade',
        ]);
        expect(result.stdout).toMatchSnapshot();
      });
    });
  });

  given('[case18] init: the route bind read faults', () => {
    const tempDir = createTempRepo({ hasDeclapractConfig: true });

    /**
     * .mock = `rhx route.bind.get`, as a broken install would fail it
     * .why = a real bind read cannot be made to fault on cue
     * .real = case27 runs the real bind read
     */
    const fakeBinDir = genTempDir({ slug: 'declapract-fake-rhx-fault' });
    writeFile({
      filePath: path.join(fakeBinDir, 'rhx'),
      content: [
        '#!/usr/bin/env bash',
        'echo "simulated route.bind.get fault" >&2',
        'exit 1',
        '',
      ].join('\n'),
    });
    fs.chmodSync(path.join(fakeBinDir, 'rhx'), 0o755);

    afterAll(() => {
      fs.rmSync(tempDir, { recursive: true, force: true });
      fs.rmSync(fakeBinDir, { recursive: true, force: true });
    });

    when('[t0] init is invoked', () => {
      then('exits 1 with a MalfunctionError, and makes no route', () => {
        const result = runSkill({
          cwd: tempDir,
          subcommand: 'init',
          env: {
            SKIP_ROUTE_BIND: '',
            PATH: `${fakeBinDir}:${process.env.PATH}`,
          },
        });

        expect(result.status).toEqual(1);
        expect(result.stdout).toContain(
          '💥 MalfunctionError: could not read the route bind (exit 1)',
        );
        expect(result.stdout).toContain('rhx route.bind.get');
        expect(result.stderr).toContain('simulated route.bind.get fault');
        expect(result.stderr).toContain('MalfunctionError');
        expect(fs.existsSync(path.join(tempDir, '.route'))).toBe(false);
        expect(
          asOutputMasked({ output: result.stdout, tempDir }),
        ).toMatchSnapshot();
      });
    });
  });

  given('[case20] init: not bound, and the bind write faults', () => {
    const tempDir = createTempRepo({ hasDeclapractConfig: true });
    const fakeBinDir = createFakeRhx({
      bindGetLine: 'not bound',
      bindSetExit: 1,
    });

    afterAll(() => {
      fs.rmSync(tempDir, { recursive: true, force: true });
      fs.rmSync(fakeBinDir, { recursive: true, force: true });
    });

    when('[t0] init is invoked', () => {
      then('makes the route, then exits 1 and never claims the bind', () => {
        const result = runSkill({
          cwd: tempDir,
          subcommand: 'init',
          env: {
            SKIP_ROUTE_BIND: '',
            PATH: `${fakeBinDir}:${process.env.PATH}`,
          },
        });

        expect(result.status).toEqual(1);
        expect(result.stdout).toContain(
          '💥 MalfunctionError: could not bind the route to this branch (exit 1)',
        );
        expect(result.stdout).toContain('rhx route.bind.set --route .route/v');
        expect(result.stdout).not.toContain('hang ten');
        expect(result.stdout).not.toContain('<->');
        expect(result.stderr).toContain('simulated route.bind.set fault');
        expect(fs.readdirSync(path.join(tempDir, '.route'))).toHaveLength(1);
        const stdoutStable = result.stdout.replace(
          /v\d{4}_\d{2}_\d{2}\.declapract\.upgrade/g,
          'v$DATE.declapract.upgrade',
        );
        expect(stdoutStable).toMatchSnapshot();
      });
    });
  });

  given('[case21] init: the bind names an absolute path', () => {
    const tempDir = createTempRepo({ hasDeclapractConfig: true });
    const boundRoute = '.route/v2025_11_25.declapract.upgrade';
    const fakeBinDir = createFakeRhx({
      bindGetLine: `bound to: ${fs.realpathSync(tempDir)}/${boundRoute}/`,
      bindSetExit: 0,
    });

    beforeAll(() => {
      fs.mkdirSync(path.join(tempDir, boundRoute), { recursive: true });
    });

    afterAll(() => {
      fs.rmSync(tempDir, { recursive: true, force: true });
      fs.rmSync(fakeBinDir, { recursive: true, force: true });
    });

    when('[t0] init is invoked', () => {
      then('reads it as the bound route and refreshes it in place', () => {
        const result = runSkill({
          cwd: tempDir,
          subcommand: 'init',
          env: {
            SKIP_ROUTE_BIND: '',
            PATH: `${fakeBinDir}:${process.env.PATH}`,
          },
        });

        expect(result.status).toEqual(0);
        expect(result.stdout).toContain(`route: ${boundRoute}/`);
        expect(result.stdout).toContain(
          'bound: this branch, so refreshed in place',
        );
        expect(fs.readdirSync(path.join(tempDir, '.route'))).toEqual([
          'v2025_11_25.declapract.upgrade',
        ]);
        expect(
          asOutputMasked({ output: result.stdout, tempDir }),
        ).toMatchSnapshot();
      });
    });
  });

  given('[case22] markers: a marker in a tracked, committed file', () => {
    const tempDir = createTempRepo({ hasDeclapractConfig: true });

    beforeAll(() => {
      writeFile({
        filePath: path.join(tempDir, 'src', 'getRate.ts'),
        content: [
          'export const getRate = () => 1;',
          '// @declapract:review: rate source moved; confirm by hand',
          '',
        ].join('\n'),
      });
      spawnSync('git', ['add', '.'], { cwd: tempDir });
      spawnSync('git', ['commit', '-m', 'add getRate'], { cwd: tempDir });
    });

    afterAll(() => {
      fs.rmSync(tempDir, { recursive: true, force: true });
    });

    when('[t0] markers is invoked', () => {
      then('the tracked marker counts', () => {
        const tracked = spawnSync('git', ['ls-files', 'src/getRate.ts'], {
          cwd: tempDir,
          encoding: 'utf-8',
        }).stdout.trim();
        expect(tracked).toEqual('src/getRate.ts');

        const result = runSkill({ cwd: tempDir, subcommand: 'markers' });

        expect(result.status).toEqual(2);
        expect(result.stdout).toContain('src/getRate.ts:2');
        expect(
          asOutputMasked({ output: result.stdout, tempDir }),
        ).toMatchSnapshot();
      });
    });
  });

  given('[case23] init: outside a git repo', () => {
    // .note = not genTempDir: its path is a symlink under this repo's .temp/,
    //         and this case needs a dir that no git repo contains
    const tempDir = fs.mkdtempSync(
      path.join(os.tmpdir(), 'declapract-upgrade-init-nogit-'),
    );

    beforeAll(() => {
      writeFile({
        filePath: path.join(tempDir, 'declapract.use.yml'),
        content: 'declared:\n  - package: declapract-typescript-ehmpathy\n',
      });
    });

    afterAll(() => {
      fs.rmSync(tempDir, { recursive: true, force: true });
    });

    when('[t0] init is invoked', () => {
      then('exits 2 with a ConstraintError that names the fix', () => {
        const result = runSkill({
          cwd: tempDir,
          subcommand: 'init',
          env: { GIT_CEILING_DIRECTORIES: os.tmpdir() },
        });

        expect(result.status).toEqual(2);
        expect(result.stdout).toContain(
          '✋ ConstraintError: could not read the current branch',
        );
        expect(result.stderr).toContain('ConstraintError');
        expect(fs.existsSync(path.join(tempDir, '.route'))).toBe(false);
        expect(
          asOutputMasked({ output: result.stdout, tempDir }),
        ).toMatchSnapshot();
      });
    });
  });

  given('[case15] init: branch bound to another route kind', () => {
    const tempDir = createTempRepo({ hasDeclapractConfig: true });
    const fakeBinDir = createFakeRhx({
      bindGetLine: 'bound to: .behavior/v2026_01_01.some-feature',
      bindSetExit: 0,
    });

    beforeAll(() => {
      fs.mkdirSync(
        path.join(tempDir, '.behavior', 'v2026_01_01.some-feature'),
        { recursive: true },
      );
    });

    afterAll(() => {
      fs.rmSync(tempDir, { recursive: true, force: true });
      fs.rmSync(fakeBinDir, { recursive: true, force: true });
    });

    when('[t0] init is invoked', () => {
      then(
        'makes a fresh dated upgrade route; the other route is untouched',
        () => {
          const result = runSkill({
            cwd: tempDir,
            subcommand: 'init',
            env: {
              SKIP_ROUTE_BIND: '',
              PATH: `${fakeBinDir}:${process.env.PATH}`,
            },
          });

          expect(result.status).toEqual(0);
          expect(result.stdout).toContain('🐢 radical!');
          const routeDirs = fs.readdirSync(path.join(tempDir, '.route'));
          expect(routeDirs).toHaveLength(1);
          expect(routeDirs[0]).toMatch(
            /^v\d{4}_\d{2}_\d{2}\.declapract\.upgrade$/,
          );
          expect(
            fs.readdirSync(
              path.join(tempDir, '.behavior', 'v2026_01_01.some-feature'),
            ),
          ).toEqual([]);

          // the same fresh-route surface as case1, reached via a real bind read
          const stdoutStable = result.stdout
            .replace(
              /v\d{4}_\d{2}_\d{2}\.declapract\.upgrade/g,
              'v$DATE.declapract.upgrade',
            )
            .replace(/branch (main|master)/g, 'branch $BRANCH');
          expect(stdoutStable).toMatchSnapshot();
        },
      );
    });
  });

  given('[case24] init: the bind read prints an unknown shape', () => {
    const tempDir = createTempRepo({ hasDeclapractConfig: true });
    const fakeBinDir = createFakeRhx({
      bindGetLine: 'route: .route/v2026_01_01.declapract.upgrade',
      bindSetExit: 0,
    });

    afterAll(() => {
      fs.rmSync(tempDir, { recursive: true, force: true });
      fs.rmSync(fakeBinDir, { recursive: true, force: true });
    });

    when('[t0] init is invoked', () => {
      then(
        'exits 1 and makes no route: unreadable is never "not bound"',
        () => {
          const result = runSkill({
            cwd: tempDir,
            subcommand: 'init',
            env: {
              SKIP_ROUTE_BIND: '',
              PATH: `${fakeBinDir}:${process.env.PATH}`,
            },
          });

          expect(result.status).toEqual(1);
          expect(result.stdout).toContain(
            '💥 MalfunctionError: could not read the route bind (unknown output)',
          );
          expect(fs.existsSync(path.join(tempDir, '.route'))).toBe(false);
          expect(
            asOutputMasked({ output: result.stdout, tempDir }),
          ).toMatchSnapshot();
        },
      );
    });
  });

  given('[case25] init: the bind names an upgrade route that is gone', () => {
    const tempDir = createTempRepo({ hasDeclapractConfig: true });
    const fakeBinDir = createFakeRhx({
      bindGetLine: 'bound to: .route/v2025_11_25.declapract.upgrade',
      bindSetExit: 0,
    });

    afterAll(() => {
      fs.rmSync(tempDir, { recursive: true, force: true });
      fs.rmSync(fakeBinDir, { recursive: true, force: true });
    });

    when('[t0] init is invoked', () => {
      then(
        'makes a fresh dated route and binds it, since naught is left to refresh',
        () => {
          const result = runSkill({
            cwd: tempDir,
            subcommand: 'init',
            env: {
              SKIP_ROUTE_BIND: '',
              PATH: `${fakeBinDir}:${process.env.PATH}`,
            },
          });

          expect(result.status).toEqual(0);
          expect(result.stdout).toContain('🐢 radical!');
          expect(result.stdout).toContain('hang ten');
          const routeDirs = fs.readdirSync(path.join(tempDir, '.route'));
          expect(routeDirs).toHaveLength(1);
          expect(routeDirs[0]).not.toEqual('v2025_11_25.declapract.upgrade');
          expect(
            asOutputMasked({ output: result.stdout, tempDir })
              .replace(
                /v\d{4}_\d{2}_\d{2}\.declapract\.upgrade/g,
                'v$DATE.declapract.upgrade',
              )
              .replace(/branch (main|master)/g, 'branch $BRANCH'),
          ).toMatchSnapshot();
        },
      );
    });
  });
});
