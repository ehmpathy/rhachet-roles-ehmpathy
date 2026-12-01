import { spawnSync } from 'child_process';
import * as fs from 'fs';
import { ConstraintError } from 'helpful-errors';
import * as path from 'path';
import { genTempDir, given, then, useThen, when } from 'test-fns';

/**
 * .what = clamp for domain.operations.lint: the scrubbed defect fails, the fix passes
 * .why  = a lint that passes the blueprint it was built to catch is no lint. each flag
 *         the defect taught must fire on the bad fixture, none may fire on the fixed one,
 *         the target flags must select the set they name, and stdout must end in the
 *         reviewer contract
 * .note = runs the dist skill: the lint execs its `.js`, and only a build that ships the
 *         `.js` beside the `.sh` serves a consumer (a src run would pass while dist breaks)
 */
describe('domain.operations.lint.sh', () => {
  const repoRoot = path.join(__dirname, '../../../../..');
  const skillPath = path.join(
    repoRoot,
    'dist/domain.roles/architect/skills/domain.operations/domain.operations.lint.sh',
  );

  // fixtures stay in src; the lint reads targets relative to the repo root
  const fixturesRel =
    'src/domain.roles/architect/skills/domain.operations/.test/domain.operations.lint';
  const fromBad = ['--from', `${fixturesRel}/blueprint.bad.md`];
  const fromGood = ['--from', `${fixturesRel}/blueprint.good.md`];

  /**
   * .what = run the dist lint skill from the repo root with the given args
   * .why  = the lint resolves targets against the repo root, and only the dist
   *         copy proves the build ships its `.js` beside the `.sh`
   */
  const runLint = (input: {
    args: string[];
  }): { stdout: string; stderr: string; exitCode: number } => {
    // fail loud with the fix when no build has run: bash alone reports only "no such file"
    if (!fs.existsSync(skillPath))
      throw new ConstraintError('the dist lint skill is absent', {
        skillPath,
        hint: 'run `npm run build` first; this suite proves the built copy',
      });
    const result = spawnSync('bash', [skillPath, ...input.args], {
      cwd: repoRoot,
      encoding: 'utf-8',
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    return {
      stdout: result.stdout ?? '',
      stderr: result.stderr ?? '',
      exitCode: result.status ?? 1,
    };
  };

  given(
    '[case1] the bad fixture, the blueprint the lint was built to catch',
    () => {
      when('[t0] the lint reads it via --from', () => {
        const result = useThen('it runs', async () =>
          runLint({ args: fromBad }),
        );

        then('exit 2', () => {
          expect(result.exitCode).toBe(2);
        });
        then('the defect fails: an orphan twin', () => {
          expect(result.stdout).toContain('orphan-twin');
          expect(result.stdout).toContain('getOneDetectedLessonCost');
          expect(result.stdout).toContain('no twin `getOneExpectedLessonCost`');
        });
        then('the defect fails: a qualifier before the noun', () => {
          expect(result.stdout).toContain('qualifier-lead');
        });
        then('the defect fails: a public step', () => {
          expect(result.stdout).toContain('pipe-through');
          expect(result.stdout).toContain('getOneLessonCostSampleRange');
        });
        then('the defect fails: misshapen twins', () => {
          expect(result.stdout).toContain('twin-shape');
          expect(result.stdout).toContain('getOneLessonPriceExpected');
        });
        then('the reviewer contract: a defect reads as blockers', () => {
          expect(result.stdout).toContain('4 blockers');
          expect(result.stdout).toContain('0 nitpicks');
          expect(result.stdout).toMatchSnapshot();
        });
      });
    },
  );

  given('[case2] the good fixture, the fix', () => {
    when('[t0] the lint reads it via --from', () => {
      const result = useThen('it runs', async () =>
        runLint({ args: fromGood }),
      );

      then('the fix passes: exit 0', () => {
        expect(result.exitCode).toBe(0);
        expect(result.stdout).toContain('no op-graph defects');
      });
      then('the reviewer contract: a clean set reads as zero', () => {
        expect(result.stdout).toContain('0 blockers');
        expect(result.stdout).toContain('0 nitpicks');
        expect(result.stdout).toMatchSnapshot();
      });
    });
  });

  given('[case3] both fixtures by glob', () => {
    when('[t0] --paths-with selects the whole set', () => {
      const result = useThen('it runs', async () =>
        runLint({ args: ['--paths-with', `${fixturesRel}/*.md`] }),
      );

      then('exit 2; both files read; the bad file defects show', () => {
        expect(result.exitCode).toBe(2);
        expect(result.stdout).toContain('files read: 2');
        expect(result.stdout).toContain('orphan-twin');
        expect(result.stdout).toMatchSnapshot();
      });
    });

    when('[t1] --paths-wout drops the bad file from the set', () => {
      const result = useThen('it runs', async () =>
        runLint({
          args: [
            '--paths-with',
            `${fixturesRel}/*.md`,
            '--paths-wout',
            `${fixturesRel}/blueprint.bad.md`,
          ],
        }),
      );

      then('exit 0; one file read; zero blockers', () => {
        expect(result.exitCode).toBe(0);
        expect(result.stdout).toContain('files read: 1');
        expect(result.stdout).toContain('blueprint.good.md');
        expect(result.stdout).toContain('0 blockers');
      });
      then("the dropped file's defects never show", () => {
        expect(result.stdout).not.toContain('getOneDetectedLessonCost');
        expect(result.stdout).toMatchSnapshot();
      });
    });
  });

  given('[case4] no target', () => {
    when('[t0] the lint runs with no args', () => {
      const result = useThen('it runs', async () => runLint({ args: [] }));

      then(
        'exit 2; the refusal names each target flag, on stdout and stderr',
        () => {
          expect(result.exitCode).toBe(2);
          expect(result.stdout).toContain('name a target');
          expect(result.stderr).toContain('name a target');
          expect(result.stdout).toMatchSnapshot();
        },
      );
    });

    when('[t1] --help is asked for', () => {
      const result = useThen('it runs', async () =>
        runLint({ args: ['--help'] }),
      );

      then('exit 0; the header names every flag and the exit codes', () => {
        expect(result.exitCode).toBe(0);
        expect(result.stdout).toContain('--paths-with');
        expect(result.stdout).toContain('exit 0 = no defect');
        expect(result.stdout).not.toContain('set -euo pipefail');
        expect(result.stdout).toMatchSnapshot();
      });
    });

    when('[t2] an unknown arg is passed', () => {
      const result = useThen('it runs', async () =>
        runLint({ args: ['--wave'] }),
      );

      then('exit 2; the refusal points to --help on both streams', () => {
        expect(result.exitCode).toBe(2);
        expect(result.stdout).toContain('unknown arg --wave (see --help)');
        expect(result.stderr).toContain('unknown arg --wave (see --help)');
        expect(result.stdout).toMatchSnapshot();
      });
    });
  });

  given('[case5] no node on PATH', () => {
    when('[t0] the lint runs on a valid target', () => {
      const result = useThen('it runs', async () => {
        // a PATH with dirname alone: the lint needs naught else before its node check
        const binDir = path.join(genTempDir({ slug: 'lint-no-node' }), 'bin');
        fs.mkdirSync(binDir);
        const dirnameReal = ['/usr/bin/dirname', '/bin/dirname'].find((at) =>
          fs.existsSync(at),
        );
        if (!dirnameReal)
          throw new ConstraintError('dirname not found in /usr/bin or /bin', {
            hint: 'install coreutils',
          });
        fs.symlinkSync(dirnameReal, path.join(binDir, 'dirname'));
        const out = spawnSync('/bin/bash', [skillPath, ...fromGood], {
          cwd: repoRoot,
          encoding: 'utf-8',
          env: { PATH: binDir, HOME: process.env.HOME ?? '' },
          stdio: ['pipe', 'pipe', 'pipe'],
        });
        return {
          stdout: out.stdout ?? '',
          stderr: out.stderr ?? '',
          exitCode: out.status ?? 1,
        };
      });

      then('exit 2; the refusal names node, on stdout and stderr', () => {
        expect(result.exitCode).toBe(2);
        expect(result.stdout).toContain('node is required');
        expect(result.stderr).toContain('node is required');
        expect(result.stdout).toMatchSnapshot();
      });
    });
  });

  given('[case6] the facts-table flags, one fixture per path', () => {
    const flagsRel =
      'src/domain.roles/architect/skills/domain.operations/.test/domain.operations.lint.flags';

    when('[t0] a blueprint with no `## facts` table', () => {
      const result = useThen('it runs', async () =>
        runLint({ args: ['--from', `${flagsRel}/blueprint.nofacts.md`] }),
      );

      then(
        'exit 2; facts-table fires on the file; a keep does not excuse it',
        () => {
          expect(result.exitCode).toBe(2);
          expect(result.stdout).toMatch(/⛔ facts-table\s+1/);
          expect(result.stdout).toContain(`${flagsRel}/blueprint.nofacts.md`);
          expect(result.stdout).toContain('keeps: 1');
          expect(result.stdout).toContain('1 blockers');
          expect(result.stdout).toMatchSnapshot();
        },
      );
    });

    when('[t1] a facts table with a stale entry and two double homes', () => {
      const result = useThen('it runs', async () =>
        runLint({ args: ['--from', `${flagsRel}/blueprint.lines.md`] }),
      );

      then(
        'exit 2; the stale flag names the op seen only in the table; double-home fires for the repeated op and the shared basis',
        () => {
          expect(result.exitCode).toBe(2);
          expect(result.stdout).toMatch(/⛔ stale-row\s+1/);
          expect(result.stdout).toContain('getOneSurfSlotOpen');
          expect(result.stdout).toMatch(/⛔ double-home\s+2/);
          expect(result.stdout).toContain(
            'two facts rows name this op: "boards in stock" and "boards free"',
          );
          expect(result.stdout).toContain(
            'same inputs and basis as `getOneBoardStock`',
          );
          expect(result.stdout).toContain('3 blockers');
          expect(result.stdout).toMatchSnapshot();
        },
      );
    });

    when('[t2] a keep with a reason on the op a flag would name', () => {
      const result = useThen('it runs', async () =>
        runLint({ args: ['--from', `${flagsRel}/blueprint.lines.kept.md`] }),
      );

      then('exit 0; the kept op is off the double-home flag', () => {
        expect(result.exitCode).toBe(0);
        expect(result.stdout).toContain('keeps: 1');
        expect(result.stdout).toMatch(/⛔ double-home\s+0/);
        expect(result.stdout).toContain('0 blockers');
        expect(result.stdout).toMatchSnapshot();
      });
    });
  });

  given('[case7] a --glossary path that is absent', () => {
    when('[t0] the lint runs on a valid target', () => {
      const result = useThen('it runs', async () =>
        runLint({
          args: [...fromGood, '--glossary', 'briefs/domain.terms/glosary.json'],
        }),
      );

      then(
        'exit 2; the refusal names the path and the fix, on stdout and stderr',
        () => {
          expect(result.exitCode).toBe(2);
          expect(result.stdout).toContain(
            '--glossary names an absent file: briefs/domain.terms/glosary.json',
          );
          expect(result.stderr).toContain('--glossary names an absent file');
          expect(result.stdout).not.toContain('0 blockers');
          expect(result.stdout).toMatchSnapshot();
        },
      );
    });
  });

  given('[case8] a target set the lint cannot read', () => {
    when('[t0] --paths-with matches no file', () => {
      const result = useThen('it runs', async () =>
        runLint({ args: ['--paths-with', 'nope/**/*.blueprint.md'] }),
      );

      then('exit 2; the refusal and its fix reach stdout and stderr', () => {
        expect(result.exitCode).toBe(2);
        expect(result.stdout).toContain(
          'no readable .md file in the target set',
        );
        expect(result.stderr).toContain(
          'no readable .md file in the target set',
        );
        expect(result.stdout).toContain('🥥 did you know?');
        expect(result.stdout).toContain(
          "rhx domain.operations.lint --paths-with '<dir>/**/*.md'",
        );
        expect(result.stdout).toMatchSnapshot();
      });
    });

    when('[t1] --diffs since-main runs in a repo with no origin', () => {
      const result = useThen('it runs', async () => {
        const repoDir = genTempDir({ slug: 'lint-no-origin', git: true });
        const out = spawnSync('bash', [skillPath, '--diffs', 'since-main'], {
          cwd: repoDir,
          encoding: 'utf-8',
          stdio: ['pipe', 'pipe', 'pipe'],
        });
        return {
          stdout: out.stdout ?? '',
          stderr: out.stderr ?? '',
          exitCode: out.status ?? 1,
        };
      });

      then(
        'exit 2; a ConstraintError names origin/main and the fix, on both streams',
        () => {
          expect(result.exitCode).toBe(2);
          expect(result.stdout).toContain(
            '✋ ConstraintError: --diffs since-main needs origin/main',
          );
          expect(result.stderr).toContain('needs origin/main');
          expect(result.stdout).toContain('🥥 did you know?');
          expect(result.stdout).toContain(
            'ask your human to fetch origin/main',
          );
          expect(result.stdout).not.toContain('git fetch');
          expect(result.stdout).toMatchSnapshot();
        },
      );
    });

    when('[t2] --limit is passed with no value', () => {
      const result = useThen('it runs', async () =>
        runLint({ args: [...fromGood, '--limit'] }),
      );

      then('exit 2; the refusal names the flag, on both streams', () => {
        expect(result.exitCode).toBe(2);
        expect(result.stdout).toContain('--limit needs a value');
        expect(result.stderr).toContain('--limit needs a value');
        expect(result.stdout).toMatchSnapshot();
      });
    });

    when('[t3] --diffs names a base other than since-main', () => {
      const result = useThen('it runs', async () =>
        runLint({ args: ['--diffs', 'since-dawn'] }),
      );

      then('exit 2; the refusal names the one base it takes', () => {
        expect(result.exitCode).toBe(2);
        expect(result.stdout).toContain('--diffs takes since-main');
        expect(result.stderr).toContain('--diffs takes since-main');
        expect(result.stdout).toMatchSnapshot();
      });
    });

    when('[t4] --limit is not a number', () => {
      const result = useThen('it runs', async () =>
        runLint({ args: [...fromGood, '--limit', 'many'] }),
      );

      then('exit 2; the refusal asks for a number on both streams', () => {
        expect(result.exitCode).toBe(2);
        expect(result.stdout).toContain('--limit must be a number');
        expect(result.stderr).toContain('--limit must be a number');
        expect(result.stdout).toMatchSnapshot();
      });
    });

    when('[t5] the run sits outside a git repo', () => {
      const result = useThen('it runs', async () => {
        const plainDir = genTempDir({ slug: 'lint-no-git' });
        fs.writeFileSync(path.join(plainDir, 'blueprint.md'), '# reef\n');
        const out = spawnSync(
          'bash',
          [skillPath, '--paths-with', 'blueprint.md'],
          { cwd: plainDir, encoding: 'utf-8' },
        );
        return {
          stdout: out.stdout ?? '',
          stderr: out.stderr ?? '',
          exitCode: out.status ?? 1,
        };
      });

      then('exit 2; the refusal says the target set is read from git', () => {
        expect(result.exitCode).toBe(2);
        expect(result.stdout).toContain('run the lint inside a git repo');
        expect(result.stderr).toContain('run the lint inside a git repo');
        expect(result.stdout).toMatchSnapshot();
      });
    });
  });

  given(
    '[case9] --diffs since-main, in a repo whose origin/main is its first commit',
    () => {
      /**
       * .what = a temp git repo with one commit, origin/main pinned to it, then the given files untracked
       * .why  = --diffs reads the files changed since the fork plus untracked; a ref on the first
       *         commit makes the fork point known with no remote to fetch
       */
      const genRepoWithDiff = (input: {
        files: Record<string, string>;
      }): string => {
        const repoDir = genTempDir({ slug: 'lint-diffs', git: true });
        const git = (args: string[]): void => {
          const out = spawnSync(
            'git',
            [
              '-c',
              'user.name=Test Human',
              '-c',
              'user.email=human@test.com',
              ...args,
            ],
            { cwd: repoDir, encoding: 'utf-8' },
          );
          if (out.status !== 0)
            throw new ConstraintError(`git ${args.join(' ')} failed`, {
              stderr: out.stderr,
            });
        };
        fs.writeFileSync(path.join(repoDir, 'shore.txt'), 'shore\n');
        git(['add', '-A']);
        git(['commit', '-q', '-m', 'shore']);
        git(['update-ref', 'refs/remotes/origin/main', 'HEAD']);
        for (const [rel, content] of Object.entries(input.files)) {
          fs.mkdirSync(path.dirname(path.join(repoDir, rel)), {
            recursive: true,
          });
          fs.writeFileSync(path.join(repoDir, rel), content);
        }
        return repoDir;
      };
      const runLintIn = (input: { cwd: string; args: string[] }) => {
        const out = spawnSync('bash', [skillPath, ...input.args], {
          cwd: input.cwd,
          encoding: 'utf-8',
          stdio: ['pipe', 'pipe', 'pipe'],
        });
        return {
          stdout: out.stdout ?? '',
          stderr: out.stderr ?? '',
          exitCode: out.status ?? 1,
        };
      };

      when('[t0] the diff adds a blueprint and a doc that names an op', () => {
        const result = useThen('it runs', async () => {
          const blueprintGood = fs.readFileSync(
            path.join(repoRoot, fixturesRel, 'blueprint.good.md'),
            'utf-8',
          );
          const repoDir = genRepoWithDiff({
            files: {
              'lesson.blueprint.md': blueprintGood,
              'notes.md': 'an example op: getOneWaveHeightExpected\n',
            },
          });
          return runLintIn({ cwd: repoDir, args: ['--diffs', 'since-main'] });
        });

        then(
          'exit 2; both files read into one graph, so the example op in the doc is flagged beside the blueprint',
          () => {
            expect(result.exitCode).toBe(2);
            expect(result.stdout).toContain('files read: 2');
            expect(result.stdout).toContain('notes.md');
            expect(result.stdout).toContain('getOneWaveHeightExpected');
            expect(result.stdout).toMatch(/⛔ orphan-twin\s+1/);
            expect(result.stdout).toMatchSnapshot();
          },
        );
      });

      when('[t1] the diff adds code alone, no .md file', () => {
        const result = useThen('it runs', async () => {
          const repoDir = genRepoWithDiff({
            files: { 'src/surf.ts': 'export const surf = 1;\n' },
          });
          return runLintIn({ cwd: repoDir, args: ['--diffs', 'since-main'] });
        });

        then(
          'exit 0; a skip that still carries the reviewer contract, so a route guard reads 0 and 0',
          () => {
            expect(result.exitCode).toBe(0);
            expect(result.stdout).toContain('🌙 skipped');
            expect(result.stdout).toContain('0 blockers');
            expect(result.stdout).toContain('0 nitpicks');
            expect(result.stdout).toMatchSnapshot();
          },
        );
      });
    },
  );

  given('[case10] the flags that tune the read', () => {
    when('[t0] --limit 0 on the bad fixture', () => {
      const result = useThen('it runs', async () =>
        runLint({ args: [...fromBad, '--limit', '0'] }),
      );

      then(
        'exit 2; each flag group names how many it left out, and how to see them',
        () => {
          expect(result.exitCode).toBe(2);
          expect(result.stdout).toContain('… 1 more; raise --limit');
          expect(result.stdout).not.toContain(
            'no twin `getOneExpectedLessonCost`',
          );
          expect(result.stdout).toContain('4 blockers');
          expect(result.stdout).toMatchSnapshot();
        },
      );
    });

    when(
      '[t1] a --glossary whose qualifier set is planned/actual, on the bad fixture',
      () => {
        const result = useThen('it runs', async () => {
          const glossaryDir = genTempDir({ slug: 'lint-glossary-set' });
          const glossaryPath = path.join(glossaryDir, 'glossary.json');
          fs.writeFileSync(
            glossaryPath,
            JSON.stringify({
              house: { qualifierSets: [['planned', 'actual']] },
            }),
          );
          return runLint({ args: [...fromBad, '--glossary', glossaryPath] });
        });

        then(
          'the expected/detected flags no longer fire; the qualifier set comes from the glossary',
          () => {
            expect(result.stdout).toMatch(/orphan-twin +0/);
            expect(result.stdout).toMatch(/qualifier-lead +0/);
            expect(result.stdout).not.toContain(
              'no twin `getOneExpectedLessonCost`',
            );
            expect(result.stdout).toMatchSnapshot();
          },
        );
      },
    );
  });
});
