import { spawnSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import { genTempDir, given, then, useThen, when } from 'test-fns';

/**
 * .what = integration tests for lines.slice.sh
 * .why  = prove the slice copies exact ranges in the order given, writes only
 *         after every range reads clean, and refuses bad input on both streams
 */
describe('lines.slice.sh', () => {
  const scriptPath = path.join(__dirname, 'lines.slice.sh');

  /**
   * .what = lay the files into a fresh temp git repo, then run the skill there
   * .why  = the skill refuses a path outside the repo, so each case owns one
   */
  const runInTempGitRepo = (input: {
    files: Record<string, string>;
    args: string[];
    git?: boolean;
  }): { stdout: string; stderr: string; exitCode: number; tempDir: string } => {
    const tempDir = genTempDir({
      slug: 'lines-slice-test',
      git: input.git ?? true,
    });
    for (const [rel, content] of Object.entries(input.files)) {
      fs.mkdirSync(path.dirname(path.join(tempDir, rel)), { recursive: true });
      fs.writeFileSync(path.join(tempDir, rel), content);
    }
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

  const doc = 'wave 1\nwave 2\nwave 3\nwave 4\nwave 5\n';

  given('[case1] a doc of five lines', () => {
    when('[t0] two ranges are sliced to stdout', () => {
      const result = useThen('it runs', async () =>
        runInTempGitRepo({
          files: { 'doc.md': doc },
          args: ['--from', 'doc.md', '--ranges', '2-3,5'],
        }),
      );

      then('exit 0; the lines print in range order', () => {
        expect(result.exitCode).toBe(0);
        expect(result.stdout).toEqual('wave 2\nwave 3\nwave 5\n');
        expect(result.stdout).toMatchSnapshot();
      });
    });

    when('[t1] a range to the end is written into a file', () => {
      const result = useThen('it runs', async () =>
        runInTempGitRepo({
          files: { 'doc.md': doc },
          args: [
            '--from',
            'doc.md',
            '--ranges',
            '4-$',
            '--into',
            'out/part.md',
          ],
        }),
      );

      then('exit 0; the file has the lines; stdout names the slice', () => {
        expect(result.exitCode).toBe(0);
        expect(
          fs.readFileSync(path.join(result.tempDir, 'out/part.md'), 'utf-8'),
        ).toEqual('wave 4\nwave 5\n');
        expect(result.stdout).toContain('sliced 2 lines of doc.md (4-$)');
        expect(result.stdout).toMatchSnapshot();
      });
    });

    when('[t2] a range is appended onto a prior file', () => {
      const result = useThen('it runs', async () =>
        runInTempGitRepo({
          files: { 'doc.md': doc, 'out.md': 'shore\n' },
          args: [
            '--from',
            'doc.md',
            '--ranges',
            '1-1',
            '--into',
            'out.md',
            '--idem',
            'append',
          ],
        }),
      );

      then('exit 0; the prior content stays ahead of the slice', () => {
        expect(result.exitCode).toBe(0);
        expect(
          fs.readFileSync(path.join(result.tempDir, 'out.md'), 'utf-8'),
        ).toEqual('shore\nwave 1\n');
        expect(result.stdout).toMatchSnapshot();
      });
    });

    when('[t3] the last line has no newline, and two ranges reach it', () => {
      const result = useThen('it runs', async () =>
        runInTempGitRepo({
          files: { 'doc.md': 'wave 1\nwave 2\nwave 3' },
          args: ['--from', 'doc.md', '--ranges', '3-$,1-2'],
        }),
      );

      then(
        'exit 0; the last line counts and stays apart from the next range',
        () => {
          expect(result.exitCode).toBe(0);
          expect(result.stdout).toEqual('wave 3\nwave 1\nwave 2\n');
          expect(result.stdout).toMatchSnapshot();
        },
      );
    });
  });

  given('[case2] bad input', () => {
    when('[t0] a range passes the end of the file', () => {
      const result = useThen('it runs', async () =>
        runInTempGitRepo({
          files: { 'doc.md': doc },
          args: ['--from', 'doc.md', '--ranges', '1-2,4-9', '--into', 'out.md'],
        }),
      );

      then('exit 2; the refusal shows on stdout and stderr', () => {
        expect(result.exitCode).toBe(2);
        expect(result.stdout).toContain("range '4-9' passes the end (5 lines)");
        expect(result.stderr).toContain("range '4-9' passes the end (5 lines)");
        expect(result.stdout).toMatchSnapshot();
      });
      then('no file is written, not even the clean first range', () => {
        expect(fs.existsSync(path.join(result.tempDir, 'out.md'))).toBe(false);
      });
    });

    when('[t1] --from names a file outside the repo', () => {
      const result = useThen('it runs', async () => {
        const outside = genTempDir({ slug: 'lines-slice-outside' });
        fs.writeFileSync(path.join(outside, 'far.md'), doc);
        return runInTempGitRepo({
          files: {},
          args: ['--from', path.join(outside, 'far.md'), '--ranges', '1-1'],
        });
      });

      then('exit 2; the refusal names the bound', () => {
        expect(result.exitCode).toBe(2);
        expect(result.stdout).toContain('--from is outside the repo');
        expect(result.stderr).toContain('--from is outside the repo');
        expect(result.stdout).toMatchSnapshot();
      });
    });

    when('[t2] an unknown arg is passed', () => {
      const result = useThen('it runs', async () =>
        runInTempGitRepo({ files: {}, args: ['--wave', 'big'] }),
      );

      then('exit 2; the refusal shows on stdout and stderr', () => {
        expect(result.exitCode).toBe(2);
        expect(result.stdout).toContain('unknown arg --wave');
        expect(result.stderr).toContain('unknown arg --wave');
        expect(result.stdout).toContain('(see --help)');
        expect(result.stdout).toMatchSnapshot();
      });
    });

    when('[t3] --into names a directory, the repo root', () => {
      const result = useThen('it runs', async () =>
        runInTempGitRepo({
          files: { 'doc.md': doc },
          args: ['--from', 'doc.md', '--ranges', '1-1', '--into', '.'],
        }),
      );

      then('exit 2; the refusal asks for a file, on both streams', () => {
        expect(result.exitCode).toBe(2);
        expect(result.stdout).toContain(
          '--into names a directory; name a file: .',
        );
        expect(result.stderr).toContain('--into names a directory');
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
        expect(result.stdout).toContain('--ranges');
        expect(result.stdout).toMatchSnapshot();
      });
    });
  });

  given('[case4] each guard that remains, one input per refusal', () => {
    const outsideDir = genTempDir({ slug: 'lines-slice-outside-into' });
    const GUARD_CASES: {
      title: string;
      files: Record<string, string>;
      args: string[];
      git: boolean;
      refusal: string;
    }[] = [
      {
        title: '[t0] --ranges is absent',
        files: { 'doc.md': doc },
        args: ['--from', 'doc.md'],
        git: true,
        refusal: '--from and --ranges are required',
      },
      {
        title: '[t1] --from names no file',
        files: {},
        args: ['--from', 'tide.md', '--ranges', '1-1'],
        git: true,
        refusal: 'no file at --from tide.md',
      },
      {
        title: '[t2] --idem is neither upsert nor append',
        files: { 'doc.md': doc },
        args: ['--from', 'doc.md', '--ranges', '1-1', '--idem', 'swell'],
        git: true,
        refusal: '--idem must be upsert or append',
      },
      {
        title: '[t3] the run sits outside a git repo',
        files: { 'doc.md': doc },
        args: ['--from', 'doc.md', '--ranges', '1-1'],
        git: false,
        refusal: 'run lines.slice inside a git repo',
      },
      {
        title: '[t4] a range runs backward',
        files: { 'doc.md': doc },
        args: ['--from', 'doc.md', '--ranges', '3-2'],
        git: true,
        refusal: "bad range '3-2'",
      },
      {
        title: '[t5] --into names a file outside the repo',
        files: { 'doc.md': doc },
        args: [
          '--from',
          'doc.md',
          '--ranges',
          '1-1',
          '--into',
          path.join(outsideDir, 'far.md'),
        ],
        git: true,
        refusal: '--into is outside the repo',
      },
    ];

    for (const thisCase of GUARD_CASES) {
      when(thisCase.title, () => {
        const result = useThen('it runs', async () =>
          runInTempGitRepo({
            files: thisCase.files,
            args: thisCase.args,
            git: thisCase.git,
          }),
        );

        then('exit 2; the refusal shows on both streams', () => {
          expect(result.exitCode).toBe(2);
          expect(result.stdout).toContain(thisCase.refusal);
          expect(result.stderr).toContain(thisCase.refusal);
          expect(result.stdout).toMatchSnapshot();
        });
      });
    }
  });
});
