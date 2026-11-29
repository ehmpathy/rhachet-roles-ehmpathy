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

/**
 * .what = run one fixture git command; throw on a nonzero exit, so a half-built fixture never
 *         reaches an assertion
 */
const gitq = (input: { cwd: string; args: string[] }): string => {
  const result = spawnSync('git', input.args, {
    cwd: input.cwd,
    encoding: 'utf-8', // node api param name
  });
  if (result.status !== 0)
    throw new Error(
      `fixture git ${input.args.join(' ')} failed in ${input.cwd} (exit ${result.status}): ${result.stderr}`,
    );
  return result.stdout ?? '';
};

const genRepo = (input: { slug: string }): string => {
  const dir = genTempDir({ slug: input.slug, git: true });
  fs.writeFileSync(path.join(dir, 'reef.md'), 'calm\n');
  fs.writeFileSync(path.join(dir, 'tide.md'), 'low\n');
  gitq({ cwd: dir, args: ['add', '.'] });
  gitq({
    cwd: dir,
    args: [
      '-c',
      'user.name=Test Human',
      '-c',
      'user.email=human@test.com',
      'commit',
      '-qm',
      'init',
    ],
  });
  return dir;
};

const runRead = (input: {
  cwd: string;
  env?: NodeJS.ProcessEnv;
}): { stdout: string; stderr: string; code: number } => {
  const result = spawnSync(
    'bash',
    [
      '-c',
      `set -uo pipefail; source "${OPS}"; get_unstaged_files_with_skip_worktree`,
    ],
    { cwd: input.cwd, env: input.env ?? process.env, encoding: 'utf-8' }, // node api param name
  );
  return {
    stdout: result.stdout ?? '',
    stderr: result.stderr ?? '',
    code: result.status ?? 1,
  };
};

describe('git.branch.rebase.aside.operations.sh', () => {
  given(
    '[case1] a repo with one unstaged edit and one skip-worktree edit',
    () => {
      when('[t0] the read runs', () => {
        const result = useBeforeAll(async () => {
          const dir = genRepo({ slug: 'rebase-aside-read' });
          fs.writeFileSync(path.join(dir, 'reef.md'), 'swell\n');
          gitq({
            cwd: dir,
            args: ['update-index', '--skip-worktree', 'tide.md'],
          });
          fs.writeFileSync(path.join(dir, 'tide.md'), 'high\n');
          // the marker git reports for tide.md: `S` is skip-worktree, `H` a plain tracked file
          const marker = gitq({
            cwd: dir,
            args: ['ls-files', '-v', 'tide.md'],
          }).trim();
          // a plain diff never names a skip-worktree path, so only the skip read can find tide.md
          const plainDiff = gitq({
            cwd: dir,
            args: ['diff', '--name-only'],
          }).trim();
          return { read: runRead({ cwd: dir }), marker, plainDiff };
        });
        then(
          'the fixture has tide.md as skip-worktree, hidden from a plain diff',
          () => {
            expect(result.marker).toEqual('S tide.md');
            expect(result.plainDiff).toEqual('reef.md');
          },
        );
        then('it lists each path once, exit 0', () => {
          expect(result.read.code).toEqual(0);
          expect(result.read.stdout.split('\n').filter(Boolean).sort()).toEqual(
            ['reef.md', 'tide.md'],
          );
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

  // .why = ls-files just listed the path; a blob read that faults must fail the list, or the
  //        path is never set aside and the rebase refuses with no word of the broken read
  given('[case3] a skip-worktree edit whose index blob git cannot read', () => {
    when('[t0] the read runs', () => {
      const result = useBeforeAll(async () => {
        const dir = genRepo({ slug: 'rebase-aside-blob-fault' });
        gitq({
          cwd: dir,
          args: ['update-index', '--skip-worktree', 'tide.md'],
        });
        fs.writeFileSync(path.join(dir, 'tide.md'), 'high\n');
        const binDir = genTempDir({ slug: 'rebase-aside-git-stub' });
        const gitReal = spawnSync('bash', ['-c', 'command -v git'])
          .stdout.toString()
          .trim();
        if (!gitReal) throw new Error('fixture: no git on PATH to wrap');
        fs.writeFileSync(
          path.join(binDir, 'git'),
          `#!/usr/bin/env bash\n[[ "$*" == "rev-parse -q --verify :tide.md" ]] && exit 1\nexec "${gitReal}" "$@"\n`,
          { mode: 0o755 },
        );
        return runRead({
          cwd: dir,
          env: {
            ...process.env,
            PATH: `${binDir}${path.delimiter}${process.env.PATH ?? ''}`,
          },
        });
      });
      then('it fails loud, exit 1, and never drops the path in silence', () => {
        expect(result.code).toEqual(1);
        expect(result.stderr).toContain(
          '💥 MalfunctionError: could not read the index blob of the skip-worktree path tide.md',
        );
      });
    });
  });

  // .why = each skip-worktree read feeds its `ls-files -v` through a process substitution; a
  //        failed ls-files must fail the read, never hand back an empty list as "no skip path"
  given('[case4] a skip-worktree edit whose `ls-files -v` git refuses', () => {
    const scene = useBeforeAll(async () => {
      const dir = genRepo({ slug: 'rebase-aside-lsfiles-fault' });
      gitq({ cwd: dir, args: ['update-index', '--skip-worktree', 'tide.md'] });
      fs.writeFileSync(path.join(dir, 'tide.md'), 'high\n');
      const binDir = genTempDir({ slug: 'rebase-aside-lsfiles-stub' });
      const gitReal = spawnSync('bash', ['-c', 'command -v git'])
        .stdout.toString()
        .trim();
      if (!gitReal) throw new Error('fixture: no git on PATH to wrap');
      fs.writeFileSync(
        path.join(binDir, 'git'),
        `#!/usr/bin/env bash\n[[ " $* " == *" ls-files -v -z"* ]] && { echo "fatal: index file corrupt" >&2; exit 128; }\nexec "${gitReal}" "$@"\n`,
        { mode: 0o755 },
      );
      return {
        dir,
        env: {
          ...process.env,
          PATH: `${binDir}${path.delimiter}${process.env.PATH ?? ''}`,
        },
      };
    });
    const runFn = (input: { call: string }) => {
      const result = spawnSync(
        'bash',
        [
          '-c',
          `set -uo pipefail; source "${OPS}"; rc=0; ${input.call} || rc=$?; echo "rc=$rc"`,
        ],
        { cwd: scene.dir, env: scene.env, encoding: 'utf-8' }, // node api param name
      );
      return { stdout: result.stdout ?? '', stderr: result.stderr ?? '' };
    };

    when('[t0] the changed-files read runs', () => {
      then(
        'it fails, never an empty list read as no skip-worktree path',
        () => {
          const result = runFn({ call: 'get_skip_worktree_changed_files' });
          expect(result.stdout).not.toContain('rc=0');
          expect(result.stdout).toMatch(/rc=[1-9]/);
        },
      );
    });

    when('[t1] the skip-worktree bits of a named list are read', () => {
      then('it fails, never an empty subset', () => {
        const result = runFn({
          call: 'get_skip_worktree_paths_of paths=tide.md',
        });
        expect(result.stdout).toMatch(/rc=[1-9]/);
      });
    });

    when(
      '[t2] begin sets the path aside and its skip-worktree bits cannot be read',
      () => {
        const result = useBeforeAll(async () => {
          const call = spawnSync(
            'bash',
            [
              '-c',
              `set -uo pipefail; source "${OPS}"; aside=$(get_aside_dir); mkdir -p "$aside"; touch "$aside/paths"; set_paths_aside label="git.branch.rebase begin" paths=tide.md`,
            ],
            { cwd: scene.dir, env: scene.env, encoding: 'utf-8' }, // node api param name
          );
          return {
            stdout: call.stdout ?? '',
            stderr: call.stderr ?? '',
            code: call.status ?? 1,
          };
        });
        then(
          'it halts with exit 1 and names the read that failed, on both streams',
          () => {
            expect(result.code).toEqual(1);
            expect(result.stdout).toContain(
              'cannot read the skip-worktree bits of the paths set aside',
            );
            expect(result.stdout).toContain('fatal: index file corrupt');
            expect(result.stderr).toEqual(result.stdout);
          },
        );
        then('the render matches its snapshot', () => {
          expect(
            result.stdout.replace(
              /\S*rebase-aside-lsfiles-fault\.[0-9a-f]+/g,
              '<repo>',
            ),
          ).toMatchSnapshot();
        });
      },
    );
  });
});
