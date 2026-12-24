import { spawnSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import { genTempDir, given, then, useThen, when } from 'test-fns';

/**
 * .what = integration tests for mvsafe.batch.sh
 * .why  = prove a pairs file moves every file or none: plan shows each move,
 *         apply makes them all, and one bad pair refuses the whole batch
 */
describe('mvsafe.batch.sh', () => {
  const scriptPath = path.join(__dirname, 'mvsafe.batch.sh');

  /**
   * .what = lay the files into a fresh temp git repo, then run the skill there
   * .why  = the skill refuses a path outside the repo, so each case owns one
   */
  const runInTempGitRepo = (input: {
    files: Record<string, string>;
    args: string[];
    links?: Record<string, string>;
    git?: boolean;
  }): { stdout: string; stderr: string; exitCode: number; tempDir: string } => {
    const tempDir = genTempDir({
      slug: 'mvsafe-batch-test',
      git: input.git ?? true,
    });
    for (const [rel, content] of Object.entries(input.files)) {
      fs.mkdirSync(path.dirname(path.join(tempDir, rel)), { recursive: true });
      fs.writeFileSync(path.join(tempDir, rel), content);
    }
    for (const [rel, target] of Object.entries(input.links ?? {}))
      fs.symlinkSync(target, path.join(tempDir, rel));
    const result = spawnSync('bash', [scriptPath, ...input.args], {
      cwd: tempDir,
      encoding: 'utf-8',
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    return {
      stdout: result.stdout ?? '',
      stderr: result.stderr ?? '',
      exitCode: result.status ?? 1,
      tempDir,
    };
  };

  const files = {
    'reef.md': 'reef',
    'kelp.md': 'kelp',
    'moves.tsv': '# reorg\n\nreef.md\tocean/reef.md\nkelp.md\tocean/kelp.md\n',
  };

  given('[case1] a pairs file of two clean moves', () => {
    when('[t0] the batch runs in plan mode', () => {
      const result = useThen('it runs', async () =>
        runInTempGitRepo({ files, args: ['--pairs', 'moves.tsv'] }),
      );

      then(
        'exit 0; each move is listed; comments and blanks are skipped',
        () => {
          expect(result.exitCode).toBe(0);
          expect(result.stdout).toContain('pairs: 2');
          expect(result.stdout).toContain('reef.md → ocean/reef.md');
          expect(result.stdout).toContain('kelp.md → ocean/kelp.md');
          expect(result.stdout).toMatchSnapshot();
        },
      );
      then('no file moves', () => {
        expect(fs.existsSync(path.join(result.tempDir, 'reef.md'))).toBe(true);
        expect(fs.existsSync(path.join(result.tempDir, 'ocean'))).toBe(false);
      });
    });

    when('[t1] the batch runs in apply mode', () => {
      const result = useThen('it runs', async () =>
        runInTempGitRepo({
          files,
          args: ['--pairs', 'moves.tsv', '--mode', 'apply'],
        }),
      );

      then('exit 0; every file moves into its new parent dir', () => {
        expect(result.exitCode).toBe(0);
        expect(result.stdout).toContain('moved 2 file(s)');
        expect(fs.existsSync(path.join(result.tempDir, 'reef.md'))).toBe(false);
        expect(
          fs.readFileSync(path.join(result.tempDir, 'ocean/kelp.md'), 'utf-8'),
        ).toEqual('kelp');
        expect(result.stdout).toMatchSnapshot();
      });
    });
  });

  given('[case2] a pairs file with one bad pair', () => {
    when('[t0] one target is already present, in apply mode', () => {
      const result = useThen('it runs', async () =>
        runInTempGitRepo({
          files: { ...files, 'ocean/kelp.md': 'prior kelp' },
          args: ['--pairs', 'moves.tsv', '--mode', 'apply'],
        }),
      );

      then(
        'exit 2; the bad pair is named; the refusal shows on both streams',
        () => {
          expect(result.exitCode).toBe(2);
          expect(result.stdout).toContain('target present: ocean/kelp.md');
          expect(result.stdout).toContain('1 pair(s) refused; no file moved');
          expect(result.stderr).toContain('target present: ocean/kelp.md');
          expect(result.stderr).toContain('1 pair(s) refused; no file moved');
          expect(result.stdout).toMatchSnapshot();
        },
      );
      then(
        'one tree: the header first, the count of every pair read, each refusal under the summary',
        () => {
          expect(result.stdout.indexOf('🐢 mvsafe.batch')).toBe(0);
          expect(result.stdout).toContain('pairs: 2');
          expect(result.stdout).toContain(
            '      └─ target present: ocean/kelp.md',
          );
        },
      );
      then('no file moves, not even the clean pair', () => {
        expect(fs.existsSync(path.join(result.tempDir, 'reef.md'))).toBe(true);
        expect(
          fs.readFileSync(path.join(result.tempDir, 'ocean/kelp.md'), 'utf-8'),
        ).toEqual('prior kelp');
      });
    });

    when('[t1] one source is named in two pairs, in apply mode', () => {
      const result = useThen('it runs', async () =>
        runInTempGitRepo({
          files: {
            ...files,
            'moves.tsv': 'reef.md\tocean/reef.md\nreef.md\tlagoon/reef.md\n',
          },
          args: ['--pairs', 'moves.tsv', '--mode', 'apply'],
        }),
      );

      then(
        'exit 2; the repeat is named on both streams; no file moves, not even the first pair',
        () => {
          expect(result.exitCode).toBe(2);
          expect(result.stdout).toContain('source named twice: reef.md');
          expect(result.stderr).toContain('source named twice: reef.md');
          expect(fs.existsSync(path.join(result.tempDir, 'reef.md'))).toBe(
            true,
          );
          expect(fs.existsSync(path.join(result.tempDir, 'ocean'))).toBe(false);
          expect(result.stdout).toMatchSnapshot();
        },
      );
    });

    when('[t2] one pair moves a dir, another a file inside it', () => {
      const result = useThen('it runs', async () =>
        runInTempGitRepo({
          files: {
            'reef/kelp.md': 'kelp',
            'moves.tsv': 'reef\tocean\nreef/kelp.md\tlagoon/kelp.md\n',
          },
          args: ['--pairs', 'moves.tsv', '--mode', 'apply'],
        }),
      );

      then(
        'exit 2; the nested pair is named on both streams; no file moves',
        () => {
          expect(result.exitCode).toBe(2);
          expect(result.stdout).toContain(
            'a pair nests under the source reef: reef/kelp.md → lagoon/kelp.md',
          );
          expect(result.stderr).toContain('a pair nests under the source reef');
          expect(fs.existsSync(path.join(result.tempDir, 'reef/kelp.md'))).toBe(
            true,
          );
          expect(fs.existsSync(path.join(result.tempDir, 'ocean'))).toBe(false);
          expect(result.stdout).toMatchSnapshot();
        },
      );
    });

    when(
      '[t3] a target runs through a symlink that leads out of the repo',
      () => {
        const result = useThen('it runs', async () => {
          const outside = genTempDir({ slug: 'mvsafe-batch-outside' });
          return runInTempGitRepo({
            files: {
              ...files,
              'moves.tsv': 'reef.md\texit/reef.md\n',
            },
            args: ['--pairs', 'moves.tsv', '--mode', 'apply'],
            links: { exit: outside },
          });
        });

        then(
          'exit 2; the resolved bound is named on both streams; no file moves',
          () => {
            expect(result.exitCode).toBe(2);
            expect(result.stdout).toContain(
              'path resolves outside the repo: reef.md → exit/reef.md',
            );
            expect(result.stderr).toContain('path resolves outside the repo');
            expect(fs.existsSync(path.join(result.tempDir, 'reef.md'))).toBe(
              true,
            );
            expect(result.stdout).toMatchSnapshot();
          },
        );
      },
    );

    when('[t4] one target sits under another target', () => {
      const result = useThen('it runs', async () =>
        runInTempGitRepo({
          files: {
            ...files,
            'moves.tsv': 'reef.md\tocean\nkelp.md\tocean/kelp.md\n',
          },
          args: ['--pairs', 'moves.tsv', '--mode', 'apply'],
        }),
      );

      then(
        'exit 2; the collision is named on both streams; no file moves, not even the first pair',
        () => {
          expect(result.exitCode).toBe(2);
          expect(result.stdout).toContain(
            'a target sits under another target ocean: kelp.md → ocean/kelp.md',
          );
          expect(result.stderr).toContain('a target sits under another target');
          expect(fs.existsSync(path.join(result.tempDir, 'reef.md'))).toBe(
            true,
          );
          expect(fs.existsSync(path.join(result.tempDir, 'ocean'))).toBe(false);
          expect(result.stdout).toMatchSnapshot();
        },
      );
    });

    when('[t5] a target sits inside its own source', () => {
      const result = useThen('it runs', async () =>
        runInTempGitRepo({
          files: {
            'reef/kelp.md': 'kelp',
            'moves.tsv': 'reef\treef/deep/reef\n',
          },
          args: ['--pairs', 'moves.tsv', '--mode', 'apply'],
        }),
      );

      then(
        'exit 2; the self-nest is named on both streams; no file moves',
        () => {
          expect(result.exitCode).toBe(2);
          expect(result.stdout).toContain(
            'a target sits inside its own source: reef → reef/deep/reef',
          );
          expect(result.stderr).toContain(
            'a target sits inside its own source',
          );
          expect(fs.existsSync(path.join(result.tempDir, 'reef/kelp.md'))).toBe(
            true,
          );
          expect(result.stdout).toMatchSnapshot();
        },
      );
    });

    when('[t6] a target sits under a file that is already present', () => {
      const result = useThen('it runs', async () =>
        runInTempGitRepo({
          files: {
            ...files,
            shore: 'a file, not a dir',
            'moves.tsv': 'reef.md\tshore/reef.md\n',
          },
          args: ['--pairs', 'moves.tsv', '--mode', 'apply'],
        }),
      );

      then(
        'exit 2; the file in the path is named on both streams; no file moves',
        () => {
          expect(result.exitCode).toBe(2);
          expect(result.stdout).toContain(
            'a target sits under a file, not a dir, shore: reef.md → shore/reef.md',
          );
          expect(result.stderr).toContain('a target sits under a file');
          expect(fs.existsSync(path.join(result.tempDir, 'reef.md'))).toBe(
            true,
          );
          expect(result.stdout).toMatchSnapshot();
        },
      );
    });
  });

  given('[case3] the contract surface', () => {
    when('[t0] --help is asked for', () => {
      const result = useThen('it runs', async () =>
        runInTempGitRepo({ files: {}, args: ['--help'] }),
      );

      then('exit 0; the header says what it does and how to call it', () => {
        expect(result.exitCode).toBe(0);
        expect(result.stdout).toContain('.what = move many files at once');
        expect(result.stdout).toContain('rhx mvsafe.batch --pairs moves.tsv');
        expect(result.stdout).toMatchSnapshot();
      });
    });

    when('[t1] an unknown arg is passed', () => {
      const result = useThen('it runs', async () =>
        runInTempGitRepo({ files, args: ['--pairs', 'moves.tsv', '--wave'] }),
      );

      then('exit 2; the refusal names the arg on stdout and stderr', () => {
        expect(result.exitCode).toBe(2);
        expect(result.stdout).toContain('unknown arg --wave');
        expect(result.stderr).toContain('unknown arg --wave');
        expect(result.stdout).toMatchSnapshot();
      });
    });

    when('[t2] --pairs names an absent file', () => {
      const result = useThen('it runs', async () =>
        runInTempGitRepo({ files: {}, args: ['--pairs', 'absent.tsv'] }),
      );

      then('exit 2; the refusal names the fix', () => {
        expect(result.exitCode).toBe(2);
        expect(result.stdout).toContain(
          'fix: rhx mvsafe.batch --pairs moves.tsv',
        );
        expect(result.stderr).toContain('--pairs <tsv file> is required');
        expect(result.stdout).toMatchSnapshot();
      });
    });
  });

  given('[case4] each guard that remains, one input per refusal', () => {
    const GUARD_CASES: {
      title: string;
      pairs: string;
      args: string[];
      git: boolean;
      refusal: string;
    }[] = [
      {
        title: '[t0] --mode is neither plan nor apply',
        pairs: files['moves.tsv'],
        args: ['--mode', 'swell'],
        git: true,
        refusal: "--mode must be plan or apply, got 'swell'",
      },
      {
        title: '[t1] the run sits outside a git repo',
        pairs: files['moves.tsv'],
        args: [],
        git: false,
        refusal: 'run mvsafe.batch inside a git repo',
      },
      {
        title: '[t2] a line names a source and no target',
        pairs: 'reef.md\n',
        args: [],
        git: true,
        refusal: 'no target for: reef.md',
      },
      {
        title: "[t3] a path climbs out with a '..' segment",
        pairs: 'reef.md\t../reef.md\n',
        args: [],
        git: true,
        refusal: "path must be repo-relative, no '..': reef.md → ../reef.md",
      },
      {
        title: '[t4] two pairs name one target',
        pairs: 'reef.md\tocean/shore.md\nkelp.md\tocean/shore.md\n',
        args: [],
        git: true,
        refusal: 'target named twice: ocean/shore.md',
      },
    ];

    for (const thisCase of GUARD_CASES) {
      when(thisCase.title, () => {
        const result = useThen('it runs', async () =>
          runInTempGitRepo({
            files: { ...files, 'moves.tsv': thisCase.pairs },
            args: ['--pairs', 'moves.tsv', ...thisCase.args],
            git: thisCase.git,
          }),
        );

        then('exit 2; the refusal shows on both streams', () => {
          expect(result.exitCode).toBe(2);
          expect(result.stdout).toContain(thisCase.refusal);
          expect(result.stderr).toContain(thisCase.refusal);
          expect(result.stdout).toMatchSnapshot();
        });
        then('no file moves', () => {
          expect(fs.existsSync(path.join(result.tempDir, 'reef.md'))).toBe(
            true,
          );
        });
      });
    }
  });

  given('[case5] a pairs file whose two pairs are both bad', () => {
    when('[t0] both targets are already present, in apply mode', () => {
      const result = useThen('it runs', async () =>
        runInTempGitRepo({
          files: {
            ...files,
            'ocean/reef.md': 'prior reef',
            'ocean/kelp.md': 'prior kelp',
          },
          args: ['--pairs', 'moves.tsv', '--mode', 'apply'],
        }),
      );

      then(
        'exit 2; each refusal is a branch of one summary, the last one closed',
        () => {
          expect(result.exitCode).toBe(2);
          expect(result.stdout).toContain('2 pair(s) refused; no file moved');
          expect(result.stdout).toContain(
            '      ├─ target present: ocean/reef.md',
          );
          expect(result.stdout).toContain(
            '      └─ target present: ocean/kelp.md',
          );
          expect(result.stderr).toContain('2 pair(s) refused; no file moved');
          expect(result.stdout).toMatchSnapshot();
        },
      );
    });
  });
});
