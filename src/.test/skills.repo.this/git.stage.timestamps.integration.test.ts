import { spawnSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import { genTempDir, given, then, useBeforeAll, when } from 'test-fns';

/**
 * .what = the git.stage.timestamps skill: its list of hits, and its halt when the hook's pattern moves
 * .why  = the skill reads its pattern from .husky/check.timestamps.sh; if that read comes back
 *         empty, a scan would report clean while the hook still refuses the commit
 * .note = each case builds a fresh repo with a copy of the real hook, so the pattern under test is
 *         the one the hook enforces
 */
const SKILL = path.join(
  __dirname,
  '../../../.agent/repo=.this/role=any/skills/git.stage.timestamps.sh',
);
const HOOK = path.join(__dirname, '../../../.husky/check.timestamps.sh');

/**
 * .what = a repo with the hook (as given) and one staged file, then the skill run there
 */
const runSkillOnStaged = (input: {
  slug: string;
  hookText: string;
  relPath: string;
  content: string;
  blobDamaged?: boolean;
  indexDamaged?: true;
  args?: string[];
  hookAbsent?: true;
  editAfterStage?: string;
}): { stdout: string; stderr: string; exitCode: number; staged: string } => {
  const cwd = genTempDir({ slug: input.slug, git: true });
  if (!input.hookAbsent) {
    fs.mkdirSync(path.join(cwd, '.husky'), { recursive: true });
    fs.writeFileSync(path.join(cwd, '.husky', 'check.timestamps.sh'), input.hookText);
  }
  fs.writeFileSync(path.join(cwd, input.relPath), input.content);
  spawnSync('git', ['add', input.relPath], { cwd });

  // an edit after the stage, so the worktree differs from the staged blob
  if (input.editAfterStage !== undefined)
    fs.writeFileSync(path.join(cwd, input.relPath), input.editAfterStage);

  // drop the staged blob's loose object, so git cannot read the staged content
  if (input.blobDamaged) {
    const sha = spawnSync('git', ['rev-parse', `:${input.relPath}`], {
      cwd,
      encoding: 'utf-8', // node api param name
    }).stdout.trim();
    fs.rmSync(path.join(cwd, '.git', 'objects', sha.slice(0, 2), sha.slice(2)));
  }

  // a corrupt index, so git cannot list what is staged
  if (input.indexDamaged) fs.writeFileSync(path.join(cwd, '.git', 'index'), 'not an index\n');
  const result = spawnSync('bash', [SKILL, ...(input.args ?? [])], {
    cwd,
    encoding: 'utf-8', // node api param name
    stdio: ['pipe', 'pipe', 'pipe'],
  });
  const staged = spawnSync('git', ['show', `:${input.relPath}`], {
    cwd,
    encoding: 'utf-8', // node api param name
  }).stdout;
  return {
    stdout: result.stdout ?? '',
    stderr: result.stderr ?? '',
    exitCode: result.status ?? 1,
    staged: staged ?? '',
  };
};

/**
 * .what = name each fixture clock in a render, so a snapshot carries no stamp the husky hook refuses
 * .note = the longer stamp first: its clock part would otherwise match the bare clock below
 */
const asSnap = (text: string): string =>
  text
    .split('2026-08-08T14:30:00Z')
    .join('[timestamp]')
    .split('14:02')
    .join('[clock]');

describe('git.stage.timestamps.sh', () => {
  const hookText = fs.readFileSync(HOOK, 'utf-8');

  given('[case1] a staged file with a clock stamp, under the real hook', () => {
    when('[t0] the skill runs in plan', () => {
      const result = useBeforeAll(async () =>
        runSkillOnStaged({
          slug: 'git-stage-timestamps-hit',
          hookText,
          relPath: 'reef.md',
          content: 'swell report\nobserved 2026-08-08T14:30:00Z\n',
        }),
      );

      then('it names the file and line of the hit, exit 2', () => {
        expect(result.exitCode).toBe(2);
        expect(result.stdout).toContain('reef.md:2:');
        expect(asSnap(result.stdout)).toMatchSnapshot();
      });
    });
  });

  given('[case2] a staged file with no clock, under the real hook', () => {
    when('[t0] the skill runs in plan', () => {
      const result = useBeforeAll(async () =>
        runSkillOnStaged({
          slug: 'git-stage-timestamps-clean',
          hookText,
          relPath: 'reef.md',
          content: 'swell report, no clock here\n',
        }),
      );

      then('it reports clean, exit 0', () => {
        expect(result.exitCode).toBe(0);
        expect(result.stdout).toContain('clean; the hook will pass');
        expect(asSnap(result.stdout)).toMatchSnapshot();
      });
    });
  });

  given('[case4] a staged file whose blob git cannot read', () => {
    when('[t0] the skill runs in plan', () => {
      const result = useBeforeAll(async () =>
        runSkillOnStaged({
          slug: 'git-stage-timestamps-badblob',
          hookText,
          relPath: 'reef.md',
          content: 'observed 2026-08-08T14:30:00Z\n',
          blobDamaged: true,
        }),
      );

      then('it halts as a malfunction on both streams, exit 1, never a clean scan', () => {
        expect(result.exitCode).toBe(1);
        expect(result.stdout).toContain(
          '💥 MalfunctionError: could not read the staged blob of reef.md',
        );
        expect(result.stderr).toEqual(result.stdout);
        expect(asSnap(result.stdout)).toMatchSnapshot();
      });
    });
  });

  given('[case8] an index git cannot read', () => {
    when('[t0] the skill runs in plan', () => {
      const result = useBeforeAll(async () =>
        runSkillOnStaged({
          slug: 'git-stage-timestamps-badindex',
          hookText,
          relPath: 'reef.md',
          content: 'observed 2026-08-08T14:30:00Z\n',
          indexDamaged: true,
        }),
      );

      then('it halts as a malfunction on both streams, exit 1, never a clean scan', () => {
        expect(result.exitCode).toBe(1);
        expect(result.stdout).toContain(
          '💥 MalfunctionError: could not scan the staged file list',
        );
        expect(result.stdout).not.toContain('the hook will pass');
        expect(result.stderr).toEqual(result.stdout);
        expect(asSnap(result.stdout)).toMatchSnapshot();
      });
    });
  });

  given('[case3] a hook whose pattern lines no longer start at column 0', () => {
    when('[t0] the skill runs on a staged stamp', () => {
      const result = useBeforeAll(async () =>
        runSkillOnStaged({
          slug: 'git-stage-timestamps-moved',
          hookText: hookText.replace(/^(TIMESTAMP_PATTERN|DURATION_PATTERN)=/gm, '  $1='),
          relPath: 'reef.md',
          content: 'observed 2026-08-08T14:30:00Z\n',
        }),
      );

      then('it halts as a malfunction on both streams, exit 1, never a clean scan', () => {
        expect(result.exitCode).toBe(1);
        expect(result.stdout).toContain('💥 MalfunctionError:');
        expect(result.stderr).toContain('💥 MalfunctionError:');
        expect(result.stdout).not.toContain('clean; the hook will pass');
        expect(asSnap(result.stdout)).toMatchSnapshot();
      });
    });
  });

  given('[case5] each refusal a caller can meet', () => {
    const CASES: {
      title: string;
      args: string[];
      content: string;
      hookAbsent?: true;
      editAfterStage?: string;
      expected: string;
    }[] = [
      { title: 'an unknown argument', args: ['--reef'], content: 'calm\n', expected: 'unknown argument: --reef' },
      { title: 'a bad --mode', args: ['--mode', 'reef'], content: 'calm\n', expected: '--mode must be plan or apply' },
      { title: 'a bare --mode', args: ['--mode'], content: 'calm\n', expected: '--mode must be plan or apply' },
      { title: 'a repo with no hook', args: [], content: 'calm\n', hookAbsent: true, expected: '.husky/check.timestamps.sh absent' },
      { title: 'apply on a hit file with an unstaged edit', args: ['--mode', 'apply'], content: 'meet at 14:02\n', editAfterStage: 'meet at 14:02, and more\n', expected: 'reef.md has an unstaged edit' },
      { title: 'apply on a stamp form past the bare-clock mask', args: ['--mode', 'apply'], content: 'observed 2026-08-08T14:30:00Z\n', expected: 'past the bare-clock mask; mask by hand as [timestamp]\n   └─ still a hit\n      └─ reef.md' },
    ];
    CASES.forEach((thisCase, index) =>
      when(`[t${index}] ${thisCase.title}`, () => {
        then('it refuses, exit 2, on both streams, and names the fix', () => {
          const result = runSkillOnStaged({
            slug: `git-stage-timestamps-refuse-${index}`,
            hookText,
            relPath: 'reef.md',
            content: thisCase.content,
            args: thisCase.args,
            hookAbsent: thisCase.hookAbsent,
            editAfterStage: thisCase.editAfterStage,
          });
          expect(result.exitCode).toBe(2);
          expect(result.stdout).toContain(thisCase.expected);
          expect(result.stderr).toContain(thisCase.expected);
          expect(asSnap(result.stdout)).toMatchSnapshot();
        });
      }),
    );
  });

  given('[case6] a staged file with a bare clock', () => {
    when('[t0] the skill runs in apply', () => {
      const result = useBeforeAll(async () =>
        runSkillOnStaged({
          slug: 'git-stage-timestamps-apply',
          hookText,
          relPath: 'reef.md',
          content: 'meet at 14:02 by the pier\n',
          args: ['--mode', 'apply'],
        }),
      );

      then('it masks the clock, re-stages it, and reports the hook will pass, exit 0', () => {
        expect(result.exitCode).toBe(0);
        expect(result.staged).toEqual('meet at 14h02 by the pier\n');
        expect(result.stdout).toContain('the hook will pass');
        expect(asSnap(result.stdout)).toMatchSnapshot();
      });
    });
  });

  given('[case7] a cwd outside a git repo', () => {
    when('[t0] the skill runs', () => {
      then('it refuses, exit 2, and names the fix, never a raw git fatal', () => {
        const outside = genTempDir({ slug: 'git-stage-timestamps-out' });
        const result = spawnSync('bash', [SKILL], {
          cwd: outside,
          encoding: 'utf-8', // node api param name
        });
        expect(result.status).toBe(2);
        expect(result.stdout).toContain('not inside a git repo');
        expect(result.stdout).not.toContain('fatal:');
        expect(asSnap(result.stdout)).toMatchSnapshot();
      });
    });
  });

  given('[case9] a human asks for help', () => {
    when('[t0] --help', () => {
      then('it prints the usage, exit 0', () => {
        const cwd = genTempDir({ slug: 'git-stage-timestamps-help', git: true });
        const result = spawnSync('bash', [SKILL, '--help'], {
          cwd,
          encoding: 'utf-8', // node api param name
        });
        expect(result.status).toBe(0);
        expect(result.stdout).toContain('usage: rhx git.stage.timestamps [--mode plan|apply]');
        expect(result.stdout).toMatchSnapshot();
      });
    });
  });
});
