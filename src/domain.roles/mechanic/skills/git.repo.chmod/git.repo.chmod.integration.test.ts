import { spawnSync } from 'child_process';
import {
  chmodSync,
  mkdirSync,
  realpathSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from 'fs';
import { join } from 'path';
import { genTempDir, given, then, when } from 'test-fns';

/**
 * .what = clamps git.repo.chmod: set or clear the exec bit of one file inside the repo, plan by default
 * .why  = raw chmod is denied; this is the one paved way, and it refuses all else:
 *         a path outside the repo, a symlink that escapes, a directory, an absent file,
 *         and any mode beyond the exec bit (numeric modes, setuid, world-write)
 */
const SKILL = join(__dirname, 'git.repo.chmod.sh');

const run = (input: {
  cwd: string;
  args: string[];
  pathPrefix?: string;
  env?: Record<string, string>;
}) => {
  const res = spawnSync('bash', [SKILL, ...input.args], {
    cwd: input.cwd,
    encoding: 'utf-8', // node api param name
    env: {
      ...process.env,
      ...(input.pathPrefix
        ? { PATH: `${input.pathPrefix}:${process.env.PATH ?? ''}` }
        : {}),
      ...(input.env ?? {}),
    },
  });
  return {
    status: res.status,
    stdout: res.stdout ?? '',
    stderr: res.stderr ?? '',
  };
};

const modeOf = (input: { path: string }): number =>
  statSync(input.path).mode & 0o7777;

/**
 * .what = run one git command in a fixture, throw on a nonzero exit
 * .why  = a half-built fixture would read as a skill defect downstream (rule.require.failfast)
 */
const gitq = (input: { cwd: string; args: string[] }): void => {
  const result = spawnSync(
    'git',
    [
      '-c',
      'user.name=Test Human',
      '-c',
      'user.email=human@test.com',
      ...input.args,
    ],
    { cwd: input.cwd, encoding: 'utf-8' },
  );
  if (result.status !== 0)
    throw new Error(
      `fixture git ${input.args.join(' ')} failed in ${input.cwd} (exit ${result.status}): ${result.stderr}`,
    );
};

const genRepo = (input: { slug: string }): string =>
  realpathSync(genTempDir({ slug: input.slug, git: true }));

const genDir = (input: { slug: string }): string =>
  realpathSync(genTempDir({ slug: input.slug }));

/**
 * .what = replace each temp dir in a render with its name, so a snapshot reads the same on any box
 */
const asMasked = (input: {
  text: string;
  dirs: Record<string, string>;
}): string =>
  Object.entries(input.dirs)
    .sort(([, a], [, b]) => b.length - a.length)
    .reduce(
      (text, [name, dir]) => text.split(dir).join(`<${name}>`),
      input.text,
    );

describe('git.repo.chmod', () => {
  given('[case1] a file inside a repo', () => {
    const root = genRepo({ slug: 'git-repo-chmod' });
    const file = join(root, 'tool.sh');
    writeFileSync(file, '#!/bin/sh\n', { mode: 0o644 });

    when('[t0] --help', () => {
      then('it prints usage, inputs, and an example, exit 0', () => {
        const res = run({ cwd: root, args: ['--help'] });
        expect(res.status).toBe(0);
        expect(res.stdout).toContain('usage');
        expect(res.stdout).toContain('--path');
        expect(res.stdout).toContain('--exec');
        expect(res.stdout).toContain('--mode');
        expect(res.stdout).toContain('example');
        expect(res.stdout).toMatchSnapshot();
      });
    });

    when('[t1] plan by default', () => {
      then(
        'it prints the file, the mode now, and the mode after, and changes naught',
        () => {
          const res = run({
            cwd: root,
            args: ['--path', 'tool.sh', '--exec', 'on'],
          });
          expect(res.status).toBe(0);
          expect(res.stdout).toContain('tool.sh');
          expect(res.stdout).toContain('644');
          expect(res.stdout).toContain('755');
          expect(res.stdout).toContain('plan only');
          expect(modeOf({ path: file })).toBe(0o644);
          expect(res.stdout).toMatchSnapshot();
        },
      );
    });

    when('[t2] --mode plan stated', () => {
      then('it changes naught', () => {
        const res = run({
          cwd: root,
          args: ['--path', 'tool.sh', '--exec', 'on', '--mode', 'plan'],
        });
        expect(res.status).toBe(0);
        expect(modeOf({ path: file })).toBe(0o644);
      });
    });

    when('[t3] apply on', () => {
      then('it sets the exec bit and reads it back', () => {
        const res = run({
          cwd: root,
          args: ['--path', 'tool.sh', '--exec', 'on', '--mode', 'apply'],
        });
        expect(res.status).toBe(0);
        expect(res.stdout).toContain('read back: 755');
        expect(modeOf({ path: file })).toBe(0o755);
        expect(res.stdout).toMatchSnapshot();
      });
    });

    // .why = a plan on a bit already set once named an apply to run, as if apply would
    //        change the mode; the plan now says naught is owed, and names no apply
    when('[t3b] plan on, with the bit already set', () => {
      then('it says the mode is already set, and names no apply', () => {
        const res = run({
          cwd: root,
          args: ['--path', 'tool.sh', '--exec', 'on'],
        });
        expect(res.status).toBe(0);
        expect(res.stdout).toContain('already 755; naught to apply');
        expect(res.stdout).not.toContain('--mode apply');
        expect(modeOf({ path: file })).toBe(0o755);
        expect(res.stdout).toMatchSnapshot();
      });
    });

    when('[t4] apply off', () => {
      then('it clears the exec bit and reads it back', () => {
        const res = run({
          cwd: root,
          args: ['--path', 'tool.sh', '--exec', 'off', '--mode', 'apply'],
        });
        expect(res.status).toBe(0);
        expect(res.stdout).toContain('read back: 644');
        expect(modeOf({ path: file })).toBe(0o644);
        expect(res.stdout).toMatchSnapshot();
      });
    });

    when('[t5] a numeric mode is given as --exec', () => {
      then('it refuses, exit 2, and names the fix', () => {
        const res = run({
          cwd: root,
          args: ['--path', 'tool.sh', '--exec', '755', '--mode', 'apply'],
        });
        expect(res.status).toBe(2);
        expect(res.stdout).toContain('ConstraintError');
        expect(res.stdout).toContain('--exec on|off');
        expect(res.stderr).toContain('--exec on|off');
        expect(modeOf({ path: file })).toBe(0o644);
        expect(res.stdout).toMatchSnapshot();
      });
    });

    when('[t6] --exec is absent', () => {
      then('it refuses, exit 2', () => {
        const res = run({ cwd: root, args: ['--path', 'tool.sh'] });
        expect(res.status).toBe(2);
        expect(res.stdout).toContain('--exec on|off');
        expect(res.stdout).toMatchSnapshot();
      });
    });

    when('[t7] --mode is neither plan nor apply', () => {
      then('it refuses, exit 2', () => {
        const res = run({
          cwd: root,
          args: ['--path', 'tool.sh', '--exec', 'on', '--mode', 'yolo'],
        });
        expect(res.status).toBe(2);
        expect(res.stdout).toContain(
          "--mode must be plan or apply, got: 'yolo'",
        );
        expect(modeOf({ path: file })).toBe(0o644);
        expect(res.stdout).toMatchSnapshot();
      });
    });

    when('[t8] an unknown argument', () => {
      then('it refuses, exit 2, and points to --help', () => {
        const res = run({
          cwd: root,
          args: ['--path', 'tool.sh', '--exec', 'on', '--wave', 'big'],
        });
        expect(res.status).toBe(2);
        expect(res.stdout).toContain('unknown argument: --wave');
        expect(res.stdout).toContain('rhx git.repo.chmod --help');
        expect(res.stderr).toContain('unknown argument: --wave');
        expect(res.stdout).toMatchSnapshot();
      });
    });

    when('[t9] --path is absent', () => {
      then('it refuses, exit 2, and names the flag', () => {
        const res = run({ cwd: root, args: ['--exec', 'on'] });
        expect(res.status).toBe(2);
        expect(res.stdout).toContain('--path is required');
        expect(res.stdout).toMatchSnapshot();
      });
    });

    when('[t10] git finds no repository', () => {
      then('it refuses, exit 2, and changes naught', () => {
        const res = run({
          cwd: root,
          args: ['--path', 'tool.sh', '--exec', 'on', '--mode', 'apply'],
          env: { GIT_DIR: join(root, 'no-such-git-dir') },
        });
        expect(res.status).toBe(2);
        expect(res.stdout).toContain('not in a git repository');
        expect(modeOf({ path: file })).toBe(0o644);
        expect(res.stdout).toMatchSnapshot();
      });
    });
  });

  given('[case2] a path that must be refused', () => {
    const root = genRepo({ slug: 'git-repo-chmod' });
    const outside = genDir({ slug: 'git-repo-chmod-out' });
    const outsideFile = join(outside, 'far.sh');
    writeFileSync(outsideFile, 'x\n', { mode: 0o644 });
    const asSnap = (text: string): string =>
      asMasked({ text, dirs: { root, outside } });

    when('[t0] the path is outside the repo root', () => {
      then('it refuses, exit 2, and leaves the file as is', () => {
        const res = run({
          cwd: root,
          args: ['--path', outsideFile, '--exec', 'on', '--mode', 'apply'],
        });
        expect(res.status).toBe(2);
        expect(res.stdout).toContain('outside');
        expect(modeOf({ path: outsideFile })).toBe(0o644);
        expect(asSnap(res.stdout)).toMatchSnapshot();
      });
    });

    when('[t1] a symlink inside the repo resolves outside', () => {
      then('it refuses, exit 2, and leaves the target as is', () => {
        symlinkSync(outsideFile, join(root, 'link.sh'));
        const res = run({
          cwd: root,
          args: ['--path', 'link.sh', '--exec', 'on', '--mode', 'apply'],
        });
        expect(res.status).toBe(2);
        expect(res.stdout).toContain('symlink');
        expect(modeOf({ path: outsideFile })).toBe(0o644);
        expect(asSnap(res.stdout)).toMatchSnapshot();
      });
    });

    when('[t2] the path is a directory', () => {
      then('it refuses, exit 2', () => {
        mkdirSync(join(root, 'adir'));
        const res = run({
          cwd: root,
          args: ['--path', 'adir', '--exec', 'on', '--mode', 'apply'],
        });
        expect(res.status).toBe(2);
        expect(res.stdout).toContain('directory');
        expect(asSnap(res.stdout)).toMatchSnapshot();
      });
    });

    when('[t3] the file is absent', () => {
      then('it refuses, exit 2', () => {
        const res = run({
          cwd: root,
          args: ['--path', 'nope.sh', '--exec', 'on', '--mode', 'apply'],
        });
        expect(res.status).toBe(2);
        expect(res.stdout).toContain('absent');
        expect(res.stdout).toMatchSnapshot();
      });
    });

    when('[t4] the file carries setuid', () => {
      then('it refuses, exit 2, and leaves the mode as is', () => {
        const f = join(root, 'suid.sh');
        writeFileSync(f, 'x\n');
        chmodSync(f, 0o4755);
        const res = run({
          cwd: root,
          args: ['--path', 'suid.sh', '--exec', 'off', '--mode', 'apply'],
        });
        expect(res.status).toBe(2);
        expect(res.stdout).toContain('beyond the exec bit');
        expect(modeOf({ path: f })).toBe(0o4755);
        expect(asSnap(res.stdout)).toMatchSnapshot();
      });
    });

    when('[t5] the file is world-writable', () => {
      then('it refuses, exit 2, and leaves the mode as is', () => {
        const f = join(root, 'ww.sh');
        writeFileSync(f, 'x\n');
        chmodSync(f, 0o666);
        const res = run({
          cwd: root,
          args: ['--path', 'ww.sh', '--exec', 'on', '--mode', 'apply'],
        });
        expect(res.status).toBe(2);
        expect(res.stdout).toContain('beyond the exec bit');
        expect(modeOf({ path: f })).toBe(0o666);
        expect(asSnap(res.stdout)).toMatchSnapshot();
      });
    });

    when('[t6] the path is neither a file nor a directory (a fifo)', () => {
      then('it refuses, exit 2, and names one regular file as the fix', () => {
        rmSync(join(root, 'pipe'), { force: true });
        const fifo = spawnSync('mkfifo', [join(root, 'pipe')]);
        if (fifo.status !== 0)
          throw new Error(`fixture mkfifo failed: ${fifo.stderr}`);
        const res = run({
          cwd: root,
          args: ['--path', 'pipe', '--exec', 'on', '--mode', 'apply'],
        });
        expect(res.status).toBe(2);
        expect(res.stdout).toContain('path is not a regular file: pipe');
        expect(asSnap(res.stdout)).toMatchSnapshot();
      });
    });
  });

  given('[case4] a chmod that the system refuses', () => {
    // .mock = chmod, a stub that answers EPERM
    // .why  = the test runs as the file's owner, so a real chmod never refuses; a root-owned file needs sudo
    // .real = case1 runs the real chmod, plan and apply
    const root = genRepo({ slug: 'git-repo-chmod-eperm' });
    const file = join(root, 'tool.sh');
    writeFileSync(file, '#!/bin/sh\n', { mode: 0o644 });
    const stubBin = genDir({ slug: 'git-repo-chmod-stub' });
    writeFileSync(
      join(stubBin, 'chmod'),
      '#!/bin/sh\necho "chmod: cannot set the mode of \'$2\': Operation not permitted" >&2\nexit 1\n',
      { mode: 0o755 },
    );

    when('[t0] apply on', () => {
      then(
        'it names the fault as a malfunction on both streams, exit 1',
        () => {
          const res = run({
            cwd: root,
            args: ['--path', 'tool.sh', '--exec', 'on', '--mode', 'apply'],
            pathPrefix: stubBin,
          });
          expect(res.status).toBe(1);
          expect(res.stdout).toContain(
            '💥 MalfunctionError: could not set mode 755',
          );
          expect(res.stdout).toContain('Operation not permitted');
          // a fault renders one frame, the same on both streams; no plan tree precedes it
          expect(res.stderr).toEqual(res.stdout);
          expect(res.stdout).not.toContain('🐢 sweet');
          expect(modeOf({ path: file })).toBe(0o644);
          // chmod names the file by its absolute temp path; mask it
          expect(
            res.stdout.split(realpathSync(root)).join('<repo>'),
          ).toMatchSnapshot();
        },
      );
    });

    when('[t1] a chmod that claims success but keeps no write', () => {
      then(
        'the read-back names the gap as a malfunction on both streams, exit 1',
        () => {
          const stubNoop = genDir({ slug: 'git-repo-chmod-stub-noop' });
          writeFileSync(join(stubNoop, 'chmod'), '#!/bin/sh\nexit 0\n', {
            mode: 0o755,
          });
          const res = run({
            cwd: root,
            args: ['--path', 'tool.sh', '--exec', 'on', '--mode', 'apply'],
            pathPrefix: stubNoop,
          });
          expect(res.status).toBe(1);
          expect(res.stdout).toContain(
            '💥 MalfunctionError: read-back differs: wanted 755, read 644 for tool.sh',
          );
          expect(res.stderr).toEqual(res.stdout);
          expect(res.stdout).not.toContain('🐢 sweet');
          expect(modeOf({ path: file })).toBe(0o644);
          expect(res.stdout).toMatchSnapshot();
        },
      );
    });
  });

  /**
   * .why = a worktree's .agent/repo=.this links into the main checkout of the SAME repo, so a
   *        live role skill with no exec bit, read from a worktree, sits outside the worktree root
   */
  given(
    '[case3] a worktree whose .agent/repo=.this links into the main worktree',
    () => {
      const main = genRepo({ slug: 'git-repo-chmod-main' });
      gitq({
        cwd: main,
        args: ['commit', '-q', '--allow-empty', '-m', 'init'],
      });
      const skillsRel = join('.agent', 'repo=.this', 'role=director', 'skills');
      mkdirSync(join(main, skillsRel), { recursive: true });
      const live = join(main, skillsRel, 'tool.sh');
      writeFileSync(live, '#!/bin/sh\n', { mode: 0o644 });
      mkdirSync(join(main, skillsRel, 'adir'));
      const outside = genDir({ slug: 'git-repo-chmod-out' });
      const outsideFile = join(outside, 'far.sh');
      writeFileSync(outsideFile, 'x\n', { mode: 0o644 });
      symlinkSync(outsideFile, join(main, skillsRel, 'esc.sh'));

      const worktree = join(genDir({ slug: 'git-repo-chmod-wt' }), 'wt');
      gitq({ cwd: main, args: ['worktree', 'add', '-q', worktree] });
      // the shape a worktree has: .agent/repo=.this is a dir, each role=<x> in it a link into main
      mkdirSync(join(worktree, '.agent', 'repo=.this'), { recursive: true });
      symlinkSync(
        join(main, '.agent', 'repo=.this', 'role=director'),
        join(worktree, '.agent', 'repo=.this', 'role=director'),
      );
      symlinkSync(
        join(main, '.agent', 'repo=.this'),
        join(worktree, '.agent', 'repo=other'),
      );

      // a foreign repo, and a second worktree of main whose .agent/repo=.this links into it
      const foreign = genRepo({ slug: 'git-repo-chmod-foreign' });
      mkdirSync(join(foreign, skillsRel), { recursive: true });
      const foreignFile = join(foreign, skillsRel, 'tool.sh');
      writeFileSync(foreignFile, '#!/bin/sh\n', { mode: 0o644 });
      const worktreeFar = join(genDir({ slug: 'git-repo-chmod-wt' }), 'wt');
      gitq({
        cwd: main,
        args: ['worktree', 'add', '-q', '-b', 'far', worktreeFar],
      });
      mkdirSync(join(worktreeFar, '.agent', 'repo=.this'), { recursive: true });
      symlinkSync(
        join(foreign, '.agent', 'repo=.this', 'role=director'),
        join(worktreeFar, '.agent', 'repo=.this', 'role=director'),
      );

      const viaThis = join(skillsRel, 'tool.sh');
      // the line that proves the carve-out was taken, and into which main worktree
      const viaLine = `├─ via:  .agent/repo=.this, into the main worktree ${main} (same git common dir)`;
      const asSnap = (text: string): string =>
        asMasked({
          text,
          dirs: { main, worktree, outside, foreign, worktreeFar },
        });

      when('[t0] plan on a role skill through the link', () => {
        then(
          'it plans, names the link it went through, shows the real path, and changes naught',
          () => {
            chmodSync(live, 0o644);
            const res = run({
              cwd: worktree,
              args: ['--path', viaThis, '--exec', 'on'],
            });
            expect(res.status).toBe(0);
            expect(res.stdout).toContain(`├─ file: ${live}`);
            expect(res.stdout).toContain(viaLine);
            expect(res.stdout).toContain('644');
            expect(res.stdout).toContain('755');
            expect(res.stdout).toContain('plan only');
            expect(modeOf({ path: live })).toBe(0o644);
            expect(asSnap(res.stdout)).toMatchSnapshot();
          },
        );
      });

      when('[t1] apply on a role skill through the link', () => {
        then(
          'it sets the exec bit on the real file, and names the link it went through',
          () => {
            const res = run({
              cwd: worktree,
              args: ['--path', viaThis, '--exec', 'on', '--mode', 'apply'],
            });
            expect(res.status).toBe(0);
            expect(res.stdout).toContain(viaLine);
            expect(res.stdout).toContain('read back: 755');
            expect(modeOf({ path: live })).toBe(0o755);
            expect(asSnap(res.stdout)).toMatchSnapshot();
          },
        );
      });

      when('[t6] the path through the link has a `..` segment', () => {
        then(
          'it refuses, exit 2: the lexical path must sit under the link with no `..`',
          () => {
            chmodSync(live, 0o644);
            const res = run({
              cwd: worktree,
              args: [
                '--path',
                // a string, not join(): join would cut the `..` before the skill sees it
                `${skillsRel}/../skills/tool.sh`,
                '--exec',
                'on',
                '--mode',
                'apply',
              ],
            });
            expect(res.status).toBe(2);
            expect(res.stdout).toContain('outside');
            expect(res.stdout).not.toContain('via:');
            expect(modeOf({ path: live })).toBe(0o644);
            expect(asSnap(res.stdout)).toMatchSnapshot();
          },
        );
      });

      when('[t2] the .agent/repo=.this link points into a foreign repo', () => {
        then('it refuses, exit 2, and leaves the foreign file as is', () => {
          const res = run({
            cwd: worktreeFar,
            args: ['--path', viaThis, '--exec', 'on', '--mode', 'apply'],
          });
          expect(res.status).toBe(2);
          expect(res.stdout).toContain('outside');
          expect(modeOf({ path: foreignFile })).toBe(0o644);
          expect(asSnap(res.stdout)).toMatchSnapshot();
        });
      });

      when(
        '[t3] a link of another name points into the same main worktree',
        () => {
          then(
            'it refuses, exit 2: only the .agent/repo=.this link is admitted',
            () => {
              chmodSync(live, 0o644);
              const res = run({
                cwd: worktree,
                args: [
                  '--path',
                  join(
                    '.agent',
                    'repo=other',
                    'role=director',
                    'skills',
                    'tool.sh',
                  ),
                  '--exec',
                  'on',
                  '--mode',
                  'apply',
                ],
              });
              expect(res.status).toBe(2);
              expect(res.stdout).toContain('outside');
              expect(modeOf({ path: live })).toBe(0o644);
              expect(asSnap(res.stdout)).toMatchSnapshot();
            },
          );
        },
      );

      when('[t4] a symlink behind the link escapes the main worktree', () => {
        then('it refuses, exit 2, and leaves the target as is', () => {
          const res = run({
            cwd: worktree,
            args: [
              '--path',
              join(skillsRel, 'esc.sh'),
              '--exec',
              'on',
              '--mode',
              'apply',
            ],
          });
          expect(res.status).toBe(2);
          expect(res.stdout).toContain('symlink');
          expect(modeOf({ path: outsideFile })).toBe(0o644);
          expect(asSnap(res.stdout)).toMatchSnapshot();
        });
      });

      when('[t5] a directory through the link', () => {
        then('it refuses, exit 2', () => {
          const res = run({
            cwd: worktree,
            args: [
              '--path',
              join(skillsRel, 'adir'),
              '--exec',
              'on',
              '--mode',
              'apply',
            ],
          });
          expect(res.status).toBe(2);
          expect(res.stdout).toContain('directory');
          expect(asSnap(res.stdout)).toMatchSnapshot();
        });
      });
    },
  );
});
