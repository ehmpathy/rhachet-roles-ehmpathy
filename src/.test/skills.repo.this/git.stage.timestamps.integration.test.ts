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
}): { stdout: string; stderr: string; exitCode: number } => {
  const cwd = genTempDir({ slug: input.slug, git: true });
  fs.mkdirSync(path.join(cwd, '.husky'), { recursive: true });
  fs.writeFileSync(path.join(cwd, '.husky', 'check.timestamps.sh'), input.hookText);
  fs.writeFileSync(path.join(cwd, input.relPath), input.content);
  spawnSync('git', ['add', input.relPath], { cwd });

  // drop the staged blob's loose object, so git cannot read the staged content
  if (input.blobDamaged) {
    const sha = spawnSync('git', ['rev-parse', `:${input.relPath}`], {
      cwd,
      encoding: 'utf-8', // node api param name
    }).stdout.trim();
    fs.rmSync(path.join(cwd, '.git', 'objects', sha.slice(0, 2), sha.slice(2)));
  }
  const result = spawnSync('bash', [SKILL], {
    cwd,
    encoding: 'utf-8', // node api param name
    stdio: ['pipe', 'pipe', 'pipe'],
  });
  return {
    stdout: result.stdout ?? '',
    stderr: result.stderr ?? '',
    exitCode: result.status ?? 1,
  };
};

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
      });
    });
  });
});
