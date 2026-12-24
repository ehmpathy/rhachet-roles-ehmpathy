import { execSync, spawnSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import { given, then, useBeforeAll, useThen, when } from 'test-fns';

import { execAsync, genTestDir } from './.test/invokeHook';

/**
 * .what = acceptance tests for the skills lifted from the ahbode mods, run via rhachet
 *         against the linked architect and mechanic roles
 * .why  = a crew reaches each lifted skill through rhachet, never by its file path;
 *         the dispatch, the built `dist/` copy, and each skill's own sub-calls
 *         (sedreplace.batch → sedreplace) must work on that road
 */

const FIXTURES_SRC = path.join(
  __dirname,
  '..',
  'src/domain.roles/architect/skills/domain.operations/.test/domain.operations.lint',
);

/**
 * .what = a linked repo with both roles, plus a few notes to act on
 * .note = returns an object: useBeforeAll proxies its value
 */
const genLinkedRepo = async (input: {
  slug: string;
}): Promise<{ dir: string }> => {
  const dir = await genTestDir({ slug: input.slug });
  await execAsync('npx rhachet roles link --role architect', { cwd: dir });
  fs.mkdirSync(path.join(dir, 'notes'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'notes', 'reef.md'), 'surf board at dawn\n');
  fs.writeFileSync(path.join(dir, 'notes', 'kelp.md'), 'kelp line\n');
  fs.writeFileSync(
    path.join(dir, 'notes', 'tide.md'),
    ['tide one', 'tide two', 'tide three', ''].join('\n'),
  );
  fs.mkdirSync(path.join(dir, 'plans'), { recursive: true });
  fs.copyFileSync(
    path.join(FIXTURES_SRC, 'blueprint.bad.md'),
    path.join(dir, 'plans', 'blueprint.bad.md'),
  );
  fs.copyFileSync(
    path.join(FIXTURES_SRC, 'blueprint.good.md'),
    path.join(dir, 'plans', 'blueprint.good.md'),
  );
  execSync('git add -A && git commit -q -m "notes"', { cwd: dir });
  return { dir };
};

/**
 * .what = run a skill the way a crew does: through rhachet
 */
const runViaRhachet = (input: {
  dir: string;
  skill: string;
  args: string[];
}): { stdout: string; stderr: string; code: number | null } => {
  const result = spawnSync(
    'npx',
    ['rhachet', 'run', '--skill', input.skill, ...input.args],
    {
      cwd: input.dir,
      encoding: 'utf-8', // node api param name
      stdio: ['pipe', 'pipe', 'pipe'],
      timeout: 120_000, // node api param name; a hang guard
    },
  );
  return {
    stdout: result.stdout ?? '',
    stderr: result.stderr ?? '',
    code: result.status,
  };
};

/**
 * .what = what the caller sees, from rhachet's 🪨 banner on, color codes and temp paths cut
 */
const asSkillRender = (input: { stdout: string; dir: string }): string => {
  // biome-ignore lint/suspicious/noControlCharactersInRegex: strip ansi color codes
  const plain = input.stdout.replace(/\x1b\[[0-9;?]*[A-Za-z]/g, '');
  const bannerAt = plain.indexOf('🪨');
  return plain.slice(Math.max(0, bannerAt)).split(input.dir).join('<repo>');
};

const SKILLS_LIFTED = [
  'domain.operations.lint',
  'git.commit.uses.await',
  'lines.slice',
  'mvsafe.batch',
  'names.list',
  'pnpm.patch',
  'sedreplace.batch',
];

describe('lifted mods (acceptance)', () => {
  given('[case1] a repo linked to the architect and mechanic roles', () => {
    const repo = useBeforeAll(async () =>
      genLinkedRepo({ slug: 'lifted-mods-help' }),
    );

    for (const skill of SKILLS_LIFTED) {
      when(`[t0] ${skill} --help runs through rhachet`, () => {
        const result = useThen('it runs', async () =>
          runViaRhachet({ dir: repo.dir, skill, args: ['--help'] }),
        );

        then(
          'exit 0; the dispatch reaches the built skill and its header',
          () => {
            expect(result.code).toBe(0);
            expect(result.stdout).toContain('.what');
          },
        );
      });
    }
  });

  given(
    '[case2] a crew renames a term across notes with sedreplace.batch',
    () => {
      const repo = useBeforeAll(async () =>
        genLinkedRepo({ slug: 'lifted-mods-sedreplace' }),
      );

      when('[t0] the plan, then the apply, run through rhachet', () => {
        const result = useThen('it runs', async () => {
          fs.writeFileSync(
            path.join(repo.dir, 'rename.tsv'),
            'surf board\twave board\n',
          );
          const args = ['--pairs', 'rename.tsv', '--glob', 'notes/*.md'];
          const plan = runViaRhachet({
            dir: repo.dir,
            skill: 'sedreplace.batch',
            args,
          });
          const reefAfterPlan = fs.readFileSync(
            path.join(repo.dir, 'notes', 'reef.md'),
            'utf-8',
          );
          const apply = runViaRhachet({
            dir: repo.dir,
            skill: 'sedreplace.batch',
            args: [...args, '--mode', 'apply'],
          });
          const reef = fs.readFileSync(
            path.join(repo.dir, 'notes', 'reef.md'),
            'utf-8',
          );
          return { plan, apply, reefAfterPlan, reef };
        });

        then(
          'the plan leaves the file as is; the apply lands the pair via the real sedreplace',
          () => {
            expect(result.plan.code).toBe(0);
            expect(result.reefAfterPlan).toBe('surf board at dawn\n');
            expect(result.apply.code).toBe(0);
            expect(result.reef).toBe('wave board at dawn\n');
            expect(
              asSkillRender({ stdout: result.apply.stdout, dir: repo.dir }),
            ).toMatchSnapshot();
          },
        );
      });
    },
  );

  given('[case3] a crew moves a note with mvsafe.batch', () => {
    const repo = useBeforeAll(async () =>
      genLinkedRepo({ slug: 'lifted-mods-mvsafe' }),
    );

    when('[t0] the apply runs through rhachet', () => {
      const result = useThen('it runs', async () => {
        fs.writeFileSync(
          path.join(repo.dir, 'moves.tsv'),
          'notes/kelp.md\tnotes/seagrass.md\n',
        );
        const run = runViaRhachet({
          dir: repo.dir,
          skill: 'mvsafe.batch',
          args: ['--pairs', 'moves.tsv', '--mode', 'apply'],
        });
        return {
          run,
          sourceFound: fs.existsSync(path.join(repo.dir, 'notes', 'kelp.md')),
          targetFound: fs.existsSync(
            path.join(repo.dir, 'notes', 'seagrass.md'),
          ),
        };
      });

      then('exit 0; the note sits at its new path, none at the old', () => {
        expect(result.run.code).toBe(0);
        expect(result.sourceFound).toBe(false);
        expect(result.targetFound).toBe(true);
        expect(
          asSkillRender({ stdout: result.run.stdout, dir: repo.dir }),
        ).toMatchSnapshot();
      });
    });
  });

  given('[case4] a crew slices lines and lists names', () => {
    const repo = useBeforeAll(async () =>
      genLinkedRepo({ slug: 'lifted-mods-slice' }),
    );

    when('[t0] lines.slice writes two lines into a new file', () => {
      const result = useThen('it runs', async () => {
        const run = runViaRhachet({
          dir: repo.dir,
          skill: 'lines.slice',
          args: [
            '--from',
            'notes/tide.md',
            '--ranges',
            '1-2',
            '--into',
            'notes/ebb.md',
          ],
        });
        const ebb = fs.readFileSync(
          path.join(repo.dir, 'notes', 'ebb.md'),
          'utf-8',
        );
        return { run, ebb };
      });

      then('exit 0; the new file has exactly the two lines asked for', () => {
        expect(result.run.code).toBe(0);
        expect(result.ebb).toBe('tide one\ntide two\n');
        expect(
          asSkillRender({ stdout: result.run.stdout, dir: repo.dir }),
        ).toMatchSnapshot();
      });
    });

    when('[t1] names.list reads a blueprint', () => {
      const result = useThen('it runs', async () =>
        runViaRhachet({
          dir: repo.dir,
          skill: 'names.list',
          args: ['--from', 'plans/blueprint.good.md', '--kind', 'ops'],
        }),
      );

      then('exit 0; each operation is listed with its count', () => {
        expect(result.code).toBe(0);
        expect(result.stdout).toMatch(/\d+\top\t\w+/);
        expect(
          asSkillRender({ stdout: result.stdout, dir: repo.dir }),
        ).toMatchSnapshot();
      });
    });
  });

  given('[case5] a crew lints a blueprint with the architect lint', () => {
    const repo = useBeforeAll(async () =>
      genLinkedRepo({ slug: 'lifted-mods-lint' }),
    );

    when('[t0] the lint reads the defect blueprint', () => {
      const result = useThen('it runs', async () =>
        runViaRhachet({
          dir: repo.dir,
          skill: 'domain.operations.lint',
          args: ['--from', 'plans/blueprint.bad.md'],
        }),
      );

      then('exit 2; the built lint and its node reader flag the defect', () => {
        expect(result.code).toBe(2);
        expect(result.stdout).toContain('orphan-twin');
        expect(result.stdout).toContain('4 blockers');
        expect(
          asSkillRender({ stdout: result.stdout, dir: repo.dir }),
        ).toMatchSnapshot();
      });
    });

    when('[t1] the lint reads the fixed blueprint', () => {
      const result = useThen('it runs', async () =>
        runViaRhachet({
          dir: repo.dir,
          skill: 'domain.operations.lint',
          args: ['--from', 'plans/blueprint.good.md'],
        }),
      );

      then('exit 0; a clean tally', () => {
        expect(result.code).toBe(0);
        expect(result.stdout).toContain('0 blockers');
      });
    });
  });

  given('[case6] a crew hands sedreplace.batch a malformed pairs file', () => {
    const repo = useBeforeAll(async () =>
      genLinkedRepo({ slug: 'lifted-mods-refusal' }),
    );

    when('[t0] the apply runs through rhachet', () => {
      const result = useThen('it runs', async () => {
        fs.writeFileSync(
          path.join(repo.dir, 'rename.tsv'),
          'surf board wave board\n',
        );
        const run = runViaRhachet({
          dir: repo.dir,
          skill: 'sedreplace.batch',
          args: [
            '--pairs',
            'rename.tsv',
            '--glob',
            'notes/*.md',
            '--mode',
            'apply',
          ],
        });
        const reef = fs.readFileSync(
          path.join(repo.dir, 'notes', 'reef.md'),
          'utf-8',
        );
        return { run, reef };
      });

      then(
        'exit 2; the refusal names the bad line on both streams; no file changes',
        () => {
          expect(result.run.code).toBe(2);
          expect(result.run.stdout).toContain(
            'no tab in line: surf board wave board',
          );
          expect(result.run.stderr).toContain(
            'no tab in line: surf board wave board',
          );
          expect(result.reef).toBe('surf board at dawn\n');
          expect(
            asSkillRender({ stdout: result.run.stdout, dir: repo.dir }),
          ).toMatchSnapshot();
        },
      );
    });
  });
});
