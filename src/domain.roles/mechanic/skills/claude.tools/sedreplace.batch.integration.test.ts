import { spawnSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import { genTempDir, given, then, useThen, when } from 'test-fns';

/**
 * .what = integration tests for sedreplace.batch.sh
 * .why  = prove each pair of a pairs file runs through the real sedreplace skill,
 *         plan by default, apply on ask, and that a malformed pair refuses loud
 */
describe('sedreplace.batch.sh', () => {
  const scriptPath = path.join(__dirname, 'sedreplace.batch.sh');
  const sedreplacePath = path.join(__dirname, 'sedreplace.sh');

  /**
   * .mock = the `npx rhachet run` dispatcher, as a pass-through to the real sedreplace.sh
   * .why  = the temp repo lives outside this repo, where no rhachet install can
   *         find the skill; the shim swaps only the dispatcher, never the replace
   * .real = the batch runs through `rhx sedreplace.batch` in this repo; the
   *         sedreplace skill itself is proven by sedreplace.integration.test.ts
   */
  const genFakeBin = (input: {
    tempDir: string;
    sedreplaceFails: boolean;
  }): string => {
    const fakeBinDir = path.join(input.tempDir, '.fakebin');
    fs.mkdirSync(fakeBinDir, { recursive: true });
    fs.writeFileSync(
      path.join(fakeBinDir, 'npx'),
      [
        '#!/usr/bin/env bash',
        // a failed sub-call, as a broken install would give
        ...(input.sedreplaceFails
          ? ['echo "rhachet: skill sedreplace not found"', 'exit 1']
          : []),
        'if [[ "$1" == "rhachet" && "$2" == "run" && "$3" == "--skill" && "$4" == "sedreplace" ]]; then',
        '  shift 4',
        `  exec bash "${sedreplacePath}" "$@"`,
        'fi',
        'echo "fake npx: unexpected call: $*" >&2',
        'exit 1',
        '',
      ].join('\n'),
    );
    fs.chmodSync(path.join(fakeBinDir, 'npx'), '755');
    return fakeBinDir;
  };

  /**
   * .what = lay the files into a fresh temp git repo, then run the skill there
   * .why  = sedreplace walks the repo it runs in, so each case owns one
   */
  const runInTempGitRepo = (input: {
    files: Record<string, string>;
    args: string[];
    sedreplaceFails?: boolean;
  }): { stdout: string; stderr: string; exitCode: number; tempDir: string } => {
    const tempDir = genTempDir({ slug: 'sedreplace-batch-test', git: true });
    for (const [rel, content] of Object.entries(input.files)) {
      fs.mkdirSync(path.dirname(path.join(tempDir, rel)), { recursive: true });
      fs.writeFileSync(path.join(tempDir, rel), content);
    }
    const fakeBinDir = genFakeBin({
      tempDir,
      sedreplaceFails: input.sedreplaceFails ?? false,
    });

    // drop BASH_ENV: a host rc file it names can define `npx`, which outranks PATH
    const envHermetic = Object.fromEntries(
      Object.entries(process.env).filter(([key]) => key !== 'BASH_ENV'),
    );
    const result = spawnSync('bash', [scriptPath, ...input.args], {
      cwd: tempDir,
      encoding: 'utf-8',
      stdio: ['pipe', 'pipe', 'pipe'],
      env: { ...envHermetic, PATH: `${fakeBinDir}:${process.env.PATH}` },
    });
    return {
      stdout: result.stdout ?? '',
      stderr: result.stderr ?? '',
      exitCode: result.status ?? 1,
      tempDir,
    };
  };

  const files = {
    'notes/reef.md': 'a surf board and a turtle\n',
    'rename.tsv':
      '# swaps\n\nsurf board\twave board\nturtle\tseaturtle\nkelp\tseagrass\n',
  };

  given('[case1] a pairs file of three swaps, two with hits', () => {
    when('[t0] the batch runs in plan mode', () => {
      const result = useThen('it runs', async () =>
        runInTempGitRepo({
          files,
          args: ['--pairs', 'rename.tsv', '--glob', 'notes/*.md'],
        }),
      );

      then('exit 0; one line per pair, with its hit count', () => {
        expect(result.exitCode).toBe(0);
        expect(result.stdout).toContain('[1] surf board → wave board');
        expect(result.stdout).toContain('[1] turtle → seaturtle');
        expect(result.stdout).toContain('[0] kelp → seagrass');
        expect(result.stdout).toContain('3 pair(s)');
        expect(result.stdout).toMatchSnapshot();
      });
      then('no file changes', () => {
        expect(
          fs.readFileSync(path.join(result.tempDir, 'notes/reef.md'), 'utf-8'),
        ).toEqual('a surf board and a turtle\n');
      });
    });

    when('[t1] the batch runs in apply mode', () => {
      const result = useThen('it runs', async () =>
        runInTempGitRepo({
          files,
          args: [
            '--pairs',
            'rename.tsv',
            '--glob',
            'notes/*.md',
            '--mode',
            'apply',
          ],
        }),
      );

      then('exit 0; every pair with a hit lands, in file order', () => {
        expect(result.exitCode).toBe(0);
        expect(
          fs.readFileSync(path.join(result.tempDir, 'notes/reef.md'), 'utf-8'),
        ).toEqual('a wave board and a seaturtle\n');
        expect(result.stdout).toMatchSnapshot();
      });
    });
  });

  given('[case2] a malformed pairs file', () => {
    when('[t0] a line has no tab', () => {
      const result = useThen('it runs', async () =>
        runInTempGitRepo({
          files: { ...files, 'bad.tsv': 'surf board wave board\n' },
          args: [
            '--pairs',
            'bad.tsv',
            '--glob',
            'notes/*.md',
            '--mode',
            'apply',
          ],
        }),
      );

      then('exit 2; the refusal names the line on stdout and stderr', () => {
        expect(result.exitCode).toBe(2);
        expect(result.stdout).toContain(
          'no tab in line: surf board wave board',
        );
        expect(result.stderr).toContain(
          'no tab in line: surf board wave board',
        );
        expect(result.stdout).toMatchSnapshot();
      });
    });

    when('[t1] a pair carries edge whitespace', () => {
      const result = useThen('it runs', async () =>
        runInTempGitRepo({
          files: { ...files, 'edge.tsv': 'surf \twave \n' },
          args: [
            '--pairs',
            'edge.tsv',
            '--glob',
            'notes/*.md',
            '--mode',
            'apply',
          ],
        }),
      );

      then('exit 2; the refusal names the trim hazard', () => {
        expect(result.exitCode).toBe(2);
        expect(result.stdout).toContain('edge whitespace in pair');
        expect(result.stderr).toContain('edge whitespace in pair');
        expect(result.stdout).toMatchSnapshot();
      });
      then('no file changes', () => {
        expect(
          fs.readFileSync(path.join(result.tempDir, 'notes/reef.md'), 'utf-8'),
        ).toEqual('a surf board and a turtle\n');
      });
    });

    when('[t2] --glob is absent', () => {
      const result = useThen('it runs', async () =>
        runInTempGitRepo({ files, args: ['--pairs', 'rename.tsv'] }),
      );

      then('exit 2; the refusal names both required flags', () => {
        expect(result.exitCode).toBe(2);
        expect(result.stdout).toContain('--pairs and --glob are required');
        expect(result.stderr).toContain('--pairs and --glob are required');
        expect(result.stdout).toMatchSnapshot();
      });
    });

    when('[t3] the sedreplace sub-call fails', () => {
      const result = useThen('it runs', async () =>
        runInTempGitRepo({
          files,
          args: ['--pairs', 'rename.tsv', '--glob', 'notes/*.md'],
          sedreplaceFails: true,
        }),
      );

      then(
        'exit 1; a MalfunctionError names the pair and shows the sub-call output on both streams',
        () => {
          expect(result.exitCode).toBe(1);
          expect(result.stdout).toContain(
            "💥 MalfunctionError: sedreplace plan failed on pair 1: 'surf board' → 'wave board'",
          );
          expect(result.stdout).toContain('skill sedreplace not found');
          expect(result.stderr).toContain('MalfunctionError');
          expect(result.stdout).toMatchSnapshot();
        },
      );
    });

    when(
      '[t4] a clean pair with a hit comes before a malformed line, in apply mode',
      () => {
        // a pair that lands before the refusal would land again on the rerun, and a new
        // text that contains the old (turtle → seaturtle) would then double up
        const result = useThen('it runs', async () =>
          runInTempGitRepo({
            files: {
              ...files,
              'late.tsv': 'turtle\tseaturtle\nkelp seagrass\n',
            },
            args: [
              '--pairs',
              'late.tsv',
              '--glob',
              'notes/*.md',
              '--mode',
              'apply',
            ],
          }),
        );

        then('exit 2; the malformed line is named on both streams', () => {
          expect(result.exitCode).toBe(2);
          expect(result.stdout).toContain('no tab in line: kelp seagrass');
          expect(result.stderr).toContain('no tab in line: kelp seagrass');
          expect(result.stdout).toMatchSnapshot();
        });
        then('no pair lands, not even the clean first one', () => {
          expect(
            fs.readFileSync(
              path.join(result.tempDir, 'notes/reef.md'),
              'utf-8',
            ),
          ).toEqual('a surf board and a turtle\n');
        });
      },
    );

    when('[t5] --pairs names an absent file', () => {
      const result = useThen('it runs', async () =>
        runInTempGitRepo({
          files,
          args: ['--pairs', 'tide.tsv', '--glob', 'notes/*.md'],
        }),
      );

      then('exit 2; the refusal names the file on both streams', () => {
        expect(result.exitCode).toBe(2);
        expect(result.stdout).toContain('pairs file not found: tide.tsv');
        expect(result.stderr).toContain('pairs file not found: tide.tsv');
        expect(result.stdout).toMatchSnapshot();
      });
    });

    when('[t6] --mode is neither plan nor apply', () => {
      const result = useThen('it runs', async () =>
        runInTempGitRepo({
          files,
          args: [
            '--pairs',
            'rename.tsv',
            '--glob',
            'notes/*.md',
            '--mode',
            'swell',
          ],
        }),
      );

      then('exit 2; the refusal names the two modes on both streams', () => {
        expect(result.exitCode).toBe(2);
        expect(result.stdout).toContain('--mode must be plan or apply');
        expect(result.stderr).toContain('--mode must be plan or apply');
        expect(result.stdout).toMatchSnapshot();
      });
    });
  });

  given('[case3] the contract surface', () => {
    when('[t0] --help is asked for', () => {
      const result = useThen('it runs', async () =>
        runInTempGitRepo({ files: {}, args: ['--help'] }),
      );

      then('exit 0; the header says what it does and how to call it', () => {
        expect(result.exitCode).toBe(0);
        expect(result.stdout).toContain('.what');
        expect(result.stdout).toContain('--pairs');
        expect(result.stdout).not.toContain('set -euo pipefail');
        expect(result.stdout).toMatchSnapshot();
      });
    });

    when('[t1] an unknown arg is passed', () => {
      const result = useThen('it runs', async () =>
        runInTempGitRepo({ files: {}, args: ['--wave'] }),
      );

      then('exit 2; the refusal points to --help on both streams', () => {
        expect(result.exitCode).toBe(2);
        expect(result.stdout).toContain('unknown arg --wave (see --help)');
        expect(result.stderr).toContain('unknown arg --wave (see --help)');
        expect(result.stdout).toMatchSnapshot();
      });
    });
  });
});
