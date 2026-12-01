import { spawnSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import { genTempDir, given, then, useThen, when } from 'test-fns';

/**
 * .what = integration tests for names.list.sh
 * .why  = prove every verb-led operation and every multi-word object in a file
 *         is listed with its count, so a rename audit starts from the full set
 */
describe('names.list.sh', () => {
  const scriptPath = path.join(__dirname, 'names.list.sh');

  /**
   * .what = lay the files into a fresh temp dir, then run the skill there
   * .why  = each case reads its own doc, apart from every other case
   */
  const runInTempDir = (input: {
    files: Record<string, string>;
    args: string[];
  }): { stdout: string; stderr: string; exitCode: number } => {
    const tempDir = genTempDir({ slug: 'names-list-test' });
    for (const [rel, content] of Object.entries(input.files)) {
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
    };
  };

  const blueprint = [
    '# blueprint: surf lessons',
    '',
    '`getOneLessonCost` reads the SurfLesson and its LessonPrice.',
    '`setLessonPrice` writes the LessonPrice; it calls `getOneLessonCost` first.',
    'Kai books the lesson.',
    '',
  ].join('\n');

  given('[case1] a blueprint with two operations and two objects', () => {
    when('[t0] all names are listed', () => {
      const result = useThen('it runs', async () =>
        runInTempDir({
          files: { 'blueprint.md': blueprint },
          args: ['--from', 'blueprint.md'],
        }),
      );

      then('exit 0; each operation is listed with its count', () => {
        expect(result.exitCode).toBe(0);
        expect(result.stdout).toContain('2\top\tgetOneLessonCost');
        expect(result.stdout).toContain('1\top\tsetLessonPrice');
      });
      then('each multi-word object is listed with its count', () => {
        expect(result.stdout).toContain('2\tobject\tLessonPrice');
        expect(result.stdout).toContain('1\tobject\tSurfLesson');
      });
      then('a one-word proper noun is not an object', () => {
        expect(result.stdout).not.toContain('Kai');
        expect(result.stdout).toMatchSnapshot();
      });
    });

    when('[t1] only operations are asked for', () => {
      const result = useThen('it runs', async () =>
        runInTempDir({
          files: { 'blueprint.md': blueprint },
          args: ['--from', 'blueprint.md', '--kind', 'ops'],
        }),
      );

      then('exit 0; operations only', () => {
        expect(result.exitCode).toBe(0);
        expect(result.stdout).toContain('getOneLessonCost');
        expect(result.stdout).not.toContain('\tobject\t');
        expect(result.stdout).toMatchSnapshot();
      });
    });
  });

  given('[case2] bad input', () => {
    when('[t0] --kind names no known kind', () => {
      const result = useThen('it runs', async () =>
        runInTempDir({
          files: { 'blueprint.md': blueprint },
          args: ['--from', 'blueprint.md', '--kind', 'verbs'],
        }),
      );

      then(
        'exit 2; the refusal lists the valid kinds on stdout and stderr',
        () => {
          expect(result.exitCode).toBe(2);
          expect(result.stdout).toContain(
            '--kind must be ops, objects, or all',
          );
          expect(result.stderr).toContain(
            '--kind must be ops, objects, or all',
          );
          expect(result.stdout).toMatchSnapshot();
        },
      );
    });

    when('[t1] --from names an absent file', () => {
      const result = useThen('it runs', async () =>
        runInTempDir({ files: {}, args: ['--from', 'absent.md'] }),
      );

      then('exit 2; the refusal names the file', () => {
        expect(result.exitCode).toBe(2);
        expect(result.stdout).toContain('file not found: absent.md');
        expect(result.stderr).toContain('file not found: absent.md');
        expect(result.stdout).toMatchSnapshot();
      });
    });

    when('[t2] an unknown arg is passed', () => {
      const result = useThen('it runs', async () =>
        runInTempDir({ files: {}, args: ['--wave'] }),
      );

      then('exit 2; the refusal points to --help on both streams', () => {
        expect(result.exitCode).toBe(2);
        expect(result.stdout).toContain('unknown arg --wave (see --help)');
        expect(result.stderr).toContain('unknown arg --wave (see --help)');
        expect(result.stdout).toMatchSnapshot();
      });
    });

    when('[t3] --from is absent', () => {
      const result = useThen('it runs', async () =>
        runInTempDir({ files: {}, args: ['--kind', 'ops'] }),
      );

      then(
        'exit 2; the refusal names the required flag on both streams',
        () => {
          expect(result.exitCode).toBe(2);
          expect(result.stdout).toContain('--from is required');
          expect(result.stderr).toContain('--from is required');
          expect(result.stdout).toMatchSnapshot();
        },
      );
    });
  });

  given('[case3] the contract surface', () => {
    when('[t0] --help is asked for', () => {
      const result = useThen('it runs', async () =>
        runInTempDir({ files: {}, args: ['--help'] }),
      );

      then('exit 0; the header says what it does and how to call it', () => {
        expect(result.exitCode).toBe(0);
        expect(result.stdout).toContain('.what');
        expect(result.stdout).toContain('--from');
        expect(result.stdout).toMatchSnapshot();
      });
    });
  });
});
