import { spawnSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import { genTempDir, given, then, useBeforeAll, when } from 'test-fns';

/**
 * .what = the unstaged-path read that rebase begin sets aside: it lists each path once, and a
 *         broken index read fails it
 * .why  = begin sets aside what this read names; a read that failed in silence would hand begin
 *         a partial list, and the rebase would then refuse to write over the path left out
 */
const OPS = path.join(__dirname, 'git.branch.rebase.aside.operations.sh');

const genRepo = (input: { slug: string }): string => {
  const dir = genTempDir({ slug: input.slug, git: true });
  fs.writeFileSync(path.join(dir, 'reef.md'), 'calm\n');
  fs.writeFileSync(path.join(dir, 'tide.md'), 'low\n');
  spawnSync('git', ['add', '.'], { cwd: dir });
  spawnSync(
    'git',
    [
      '-c',
      'user.name=Test Human',
      '-c',
      'user.email=human@test.com',
      'commit',
      '-qm',
      'init',
    ],
    { cwd: dir },
  );
  return dir;
};

const runRead = (input: { cwd: string }): { stdout: string; code: number } => {
  const result = spawnSync(
    'bash',
    [
      '-c',
      `set -uo pipefail; source "${OPS}"; get_unstaged_files_with_skip_worktree`,
    ],
    { cwd: input.cwd, encoding: 'utf-8' }, // node api param name
  );
  return { stdout: result.stdout ?? '', code: result.status ?? 1 };
};

describe('git.branch.rebase.aside.operations.sh', () => {
  given(
    '[case1] a repo with one unstaged edit and one skip-worktree edit',
    () => {
      when('[t0] the read runs', () => {
        const result = useBeforeAll(async () => {
          const dir = genRepo({ slug: 'rebase-aside-read' });
          fs.writeFileSync(path.join(dir, 'reef.md'), 'swell\n');
          spawnSync('git', ['update-index', '--skip-worktree', 'tide.md'], {
            cwd: dir,
          });
          fs.writeFileSync(path.join(dir, 'tide.md'), 'high\n');
          return runRead({ cwd: dir });
        });
        then('it lists each path once, exit 0', () => {
          expect(result.code).toEqual(0);
          expect(result.stdout.split('\n').filter(Boolean).sort()).toEqual([
            'reef.md',
            'tide.md',
          ]);
        });
      });
    },
  );

  given('[case2] a repo whose index git cannot read', () => {
    when('[t0] the read runs', () => {
      const result = useBeforeAll(async () => {
        const dir = genRepo({ slug: 'rebase-aside-badindex' });
        fs.writeFileSync(path.join(dir, '.git', 'index'), 'not an index');
        return runRead({ cwd: dir });
      });
      then('it fails with exit 1, never a partial list', () => {
        expect(result.code).toEqual(1);
      });
    });
  });
});
