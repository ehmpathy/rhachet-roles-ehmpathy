import { spawnSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import { genTempDir, given, then, useBeforeAll, useThen, when } from 'test-fns';

import { getLiveGithubToken } from '@src/.test/getLiveGithubToken';
import { isLiveTargeted } from '@src/.test/isLiveTargeted';

/**
 * .what = the git.branch.merge.pr skill: merge an open pr's head into this branch, plan by default
 * .why  = a crew that builds on a pr must carry its commits, never twin them; the skill refuses a
 *         stale local ref, the default branch, and bad input, never commits, and names each conflict
 * .note = gh is the one remote boundary: a stub on PATH answers `gh pr view` with the head the
 *         scene declares (howto.mock-cli-via-path); git runs for real in a temp repo
 * .note = [case10] proves the stub's contract on the real github: `gh pr view` on a merged pr of
 *         this public repo, read-only, with the ehmpath test token; it runs only under TEST_LIVE=github
 */
const SKILL = path.join(
  __dirname,
  '../../../.agent/repo=.this/role=any/skills/git.branch.merge.pr.sh',
);

const PR_REF = 'turtle/reef-fix';

/**
 * .what = run one git command in the scene; throw on a nonzero exit
 * .why  = a half-built fixture would read as a skill defect downstream (rule.require.failfast)
 */
const gitq = (input: { cwd: string; args: string[] }): string => {
  const result = spawnSync(
    'git',
    ['-c', 'user.name=Test Human', '-c', 'user.email=human@test.com', ...input.args],
    { cwd: input.cwd, encoding: 'utf-8' }, // node api param name
  );
  if (result.status !== 0)
    throw new Error(
      `fixture git ${input.args.join(' ')} failed in ${input.cwd} (exit ${result.status}): ${result.stderr}`,
    );
  return (result.stdout ?? '').trim();
};

/**
 * .what = a repo on a feature branch, whose origin/<pr ref> is one commit ahead of it
 * .note = the pr commit edits the last line of reef.md; `localCommit` adds a feature-branch
 *         commit on that same line, so the merge conflicts
 */
const genScene = (input: {
  slug: string;
  branch?: string;
  localCommit?: boolean;
}) => {
  const cwd = genTempDir({ slug: input.slug, git: true });
  fs.writeFileSync(path.join(cwd, 'reef.md'), 'one\ntwo\nthree\nfour\nfive\n');
  gitq({ cwd, args: ['add', 'reef.md'] });
  gitq({ cwd, args: ['commit', '-qm', 'init'] });
  gitq({ cwd, args: ['checkout', '-qB', 'base'] });

  // the pr: one commit on its own branch, published as origin/<pr ref>
  gitq({ cwd, args: ['checkout', '-qb', 'pr-work'] });
  fs.writeFileSync(path.join(cwd, 'reef.md'), 'one\ntwo\nthree\nfour\nFIVE\n');
  gitq({ cwd, args: ['commit', '-qam', 'pr: raise the last wave'] });
  const prOid = gitq({ cwd, args: ['rev-parse', 'HEAD'] });
  gitq({ cwd, args: ['update-ref', `refs/remotes/origin/${PR_REF}`, prOid] });

  // this branch: from the base, with an optional commit that collides with the pr
  // .note = -B: the temp repo already has a main, and the case3 scene checks out main itself
  gitq({ cwd, args: ['checkout', '-qB', input.branch ?? 'turtle/build-on', 'base'] });
  if (input.localCommit) {
    fs.writeFileSync(path.join(cwd, 'reef.md'), 'one\ntwo\nthree\nfour\nfive!\n');
    gitq({ cwd, args: ['commit', '-qam', 'local: a different last wave'] });
  }
  const headBefore = gitq({ cwd, args: ['rev-parse', 'HEAD'] });
  const gitDir = gitq({ cwd, args: ['rev-parse', '--absolute-git-dir'] });

  // the gh stub: answers `gh pr view` with the head ref and the oid the scene names
  const stubDir = path.join(gitDir, 'stub-bin');
  fs.mkdirSync(stubDir, { recursive: true });
  fs.writeFileSync(
    path.join(stubDir, 'gh'),
    [
      '#!/usr/bin/env bash',
      'if [[ -n "${STUB_GH_FAIL:-}" ]]; then echo "gh: no pull request found for 42" >&2; exit 1; fi',
      `echo "${PR_REF} \${STUB_GH_OID}"`,
      '',
    ].join('\n'),
    { mode: 0o755 },
  );

  const run = (verb: { args: string[]; ghOid?: string; ghFail?: boolean }) => {
    const result = spawnSync('bash', [SKILL, ...verb.args], {
      cwd,
      encoding: 'utf-8', // node api param name
      env: {
        ...process.env,
        PATH: `${stubDir}${path.delimiter}${process.env.PATH ?? ''}`,
        STUB_GH_OID: verb.ghOid ?? prOid,
        ...(verb.ghFail ? { STUB_GH_FAIL: '1' } : {}),
      },
    });
    return {
      code: result.status ?? 1,
      stdout: result.stdout ?? '',
      stderr: result.stderr ?? '',
    };
  };

  // a render with the per-run oids and the temp git dir masked, so a snapshot reads the same anywhere
  const asSnap = (text: string): string =>
    text
      .split(gitDir)
      .join('<git-dir>')
      .split(prOid)
      .join('<pr-oid>')
      .split(prOid.slice(0, 8))
      .join('<pr-oid8>');

  const isMergeInProgress = (): boolean =>
    fs.existsSync(path.join(gitDir, 'MERGE_HEAD'));

  return { cwd, run, prOid, headBefore, gitDir, asSnap, isMergeInProgress };
};

describe('git.branch.merge.pr.sh', () => {
  given('[case1] a feature branch, and a pr one commit ahead', () => {
    when('[t0] plan, the default', () => {
      const result = useBeforeAll(async () => {
        const scene = genScene({ slug: 'git-branch-merge-pr-plan' });
        return { scene, res: scene.run({ args: ['--pr', '42'] }) };
      });

      then('it names the pr head and the one new commit, and changes naught', () => {
        expect(result.res.code).toEqual(0);
        expect(result.res.stdout).toContain(`merge:  origin/${PR_REF}`);
        expect(result.res.stdout).toContain('new commits: 1');
        expect(result.res.stdout).toContain('plan only; naught changed');
        expect(result.scene.isMergeInProgress()).toEqual(false);
        expect(
          fs.readFileSync(path.join(result.scene.cwd, 'reef.md'), 'utf-8'),
        ).toEqual('one\ntwo\nthree\nfour\nfive\n');
        expect(result.scene.asSnap(result.res.stdout)).toMatchSnapshot();
      });
    });

    when('[t1] apply, then abort', () => {
      const result = useBeforeAll(async () => {
        const scene = genScene({ slug: 'git-branch-merge-pr-apply' });
        const applied = scene.run({ args: ['--pr', '42', '--mode', 'apply'] });
        const staged = gitq({ cwd: scene.cwd, args: ['show', ':reef.md'] });
        const mergeAfterApply = scene.isMergeInProgress();
        const headAfterApply = gitq({ cwd: scene.cwd, args: ['rev-parse', 'HEAD'] });
        const aborted = scene.run({ args: ['--abort'] });
        return {
          scene,
          applied,
          staged,
          mergeAfterApply,
          headAfterApply,
          aborted,
          mergeAfterAbort: scene.isMergeInProgress(),
        };
      });

      then('apply merges into the index, exit 0, and names the commit owed', () => {
        expect(result.applied.code).toEqual(0);
        expect(result.applied.stdout).toContain('merged into the index; commit owed');
        expect(result.applied.stdout).toContain('rhx git.commit.set');
        expect(result.staged).toEqual('one\ntwo\nthree\nfour\nFIVE');
        expect(result.mergeAfterApply).toEqual(true);
        expect(result.scene.asSnap(result.applied.stdout)).toMatchSnapshot();
      });

      then('apply never commits: the head stays where it was', () => {
        expect(result.headAfterApply).toEqual(result.scene.headBefore);
      });

      then('abort undoes the merge, exit 0', () => {
        expect(result.aborted.code).toEqual(0);
        expect(result.aborted.stdout).toContain('merge aborted');
        expect(result.mergeAfterAbort).toEqual(false);
      });

      then('the abort render matches its snapshot', () => {
        expect(result.scene.asSnap(result.aborted.stdout)).toMatchSnapshot();
      });
    });

    when('[t2] --help', () => {
      then('it prints the usage, exit 0', () => {
        const scene = genScene({ slug: 'git-branch-merge-pr-help' });
        const res = scene.run({ args: ['--help'] });
        expect(res.code).toEqual(0);
        expect(res.stdout).toContain('usage: rhx git.branch.merge.pr --pr <n>');
        expect(res.stdout).toMatchSnapshot();
      });
    });
  });

  given('[case2] input or a place the skill must refuse', () => {
    const scene = useBeforeAll(async () =>
      genScene({ slug: 'git-branch-merge-pr-refuse' }),
    );

    const REFUSALS: { title: string; args: string[]; expected: string }[] = [
      { title: 'no --pr', args: [], expected: '--pr <n> is required, a pr number' },
      {
        title: 'a --pr that is not a number',
        args: ['--pr', 'reef'],
        expected: '--pr <n> is required, a pr number',
      },
      {
        title: 'a --mode that is neither plan nor apply',
        args: ['--pr', '42', '--mode', 'yolo'],
        expected: "--mode must be plan or apply, got 'yolo'",
      },
      {
        title: 'an --unstaged other than aside',
        args: ['--pr', '42', '--unstaged', 'include'],
        expected: "--unstaged must be aside, got 'include'",
      },
      {
        title: 'an unknown argument',
        args: ['--pr', '42', '--wave'],
        expected: 'unknown argument: --wave',
      },
      {
        title: '--restore with no --pr',
        args: ['--restore'],
        expected: '--restore needs --pr <n>',
      },
      // a value flag as the last arg: the refusal, never a raw `shift` fault
      {
        title: 'a bare --pr',
        args: ['--pr'],
        expected: '--pr <n> is required, a pr number',
      },
      {
        title: 'a bare --mode',
        args: ['--pr', '42', '--mode'],
        expected: "--mode must be plan or apply, got ''",
      },
      {
        title: 'a bare --unstaged',
        args: ['--pr', '42', '--unstaged'],
        expected: "--unstaged must be aside, got ''",
      },
    ];

    REFUSALS.forEach((thisCase, index) =>
      when(`[t${index}] ${thisCase.title}`, () => {
        then('it refuses, exit 2, on both streams, and changes naught', () => {
          const res = scene.run({ args: thisCase.args });
          expect(res.code).toEqual(2);
          expect(res.stdout).toContain(`✋ ConstraintError: ${thisCase.expected}`);
          expect(res.stderr).toContain(`✋ ConstraintError: ${thisCase.expected}`);
          expect(scene.isMergeInProgress()).toEqual(false);
          expect(res.stdout).toMatchSnapshot();
        });
      }),
    );

    when(`[t${REFUSALS.length}] the local origin ref lags the pr head on github`, () => {
      then('it refuses, exit 2, names both oids, and changes naught', () => {
        const githubOid = 'f'.repeat(40);
        const res = scene.run({ args: ['--pr', '42', '--mode', 'apply'], ghOid: githubOid });
        expect(res.code).toEqual(2);
        expect(res.stdout).toContain(`✋ ConstraintError: origin/${PR_REF} lags pr #42's head`);
        expect(res.stdout).toContain(`├─ local:  ${scene.prOid}`);
        expect(res.stdout).toContain(`├─ github: ${githubOid}`);
        expect(res.stderr).toContain('lags pr #42');
        expect(scene.isMergeInProgress()).toEqual(false);
        expect(scene.asSnap(res.stdout)).toMatchSnapshot();
      });
    });

    when(`[t${REFUSALS.length + 1}] gh cannot read the pr`, () => {
      then('it halts as a malfunction, exit 1, on both streams, with what gh said', () => {
        const res = scene.run({ args: ['--pr', '42'], ghFail: true });
        expect(res.code).toEqual(1);
        expect(res.stdout).toContain('💥 MalfunctionError: could not read pr #42 from github');
        expect(res.stdout).toContain('gh said: gh: no pull request found for 42');
        expect(res.stderr).toContain('💥 MalfunctionError');
        expect(res.stdout).toMatchSnapshot();
      });
    });

    when(`[t${REFUSALS.length + 2}] --restore with no aside patch on disk`, () => {
      then('it says naught is left to restore, exit 0', () => {
        const res = scene.run({ args: ['--pr', '42', '--restore'] });
        expect(res.code).toEqual(0);
        expect(res.stdout).toContain('no aside patch left for pr #42; naught to restore');
        expect(scene.asSnap(res.stdout)).toMatchSnapshot();
      });
    });
  });

  given('[case3] the checkout is on main', () => {
    when('[t0] apply', () => {
      then('it refuses, exit 2: a pr merges into a feature branch only', () => {
        const scene = genScene({ slug: 'git-branch-merge-pr-main', branch: 'main' });
        const res = scene.run({ args: ['--pr', '42', '--mode', 'apply'] });
        expect(res.code).toEqual(2);
        expect(res.stdout).toContain(
          '✋ ConstraintError: this branch is main; merge a pr into a feature branch only',
        );
        expect(scene.isMergeInProgress()).toEqual(false);
        expect(res.stdout).toMatchSnapshot();
      });
    });
  });

  given('[case4] the branch already carries the pr head', () => {
    when('[t0] apply after a merge was committed', () => {
      then('it says already carried, exit 0, and changes naught', () => {
        const scene = genScene({ slug: 'git-branch-merge-pr-carried' });
        gitq({ cwd: scene.cwd, args: ['merge', '-q', '--no-ff', '-m', 'carry', `origin/${PR_REF}`] });
        const res = scene.run({ args: ['--pr', '42', '--mode', 'apply'] });
        expect(res.code).toEqual(0);
        expect(res.stdout).toContain('new commits: 0');
        expect(res.stdout).toContain('already carried; naught to merge');
        expect(scene.isMergeInProgress()).toEqual(false);
        expect(scene.asSnap(res.stdout)).toMatchSnapshot();
      });
    });
  });

  given('[case5] a branch commit that collides with the pr on one line', () => {
    when('[t0] apply', () => {
      const result = useBeforeAll(async () => {
        const scene = genScene({ slug: 'git-branch-merge-pr-conflict', localCommit: true });
        const res = scene.run({ args: ['--pr', '42', '--mode', 'apply'] });
        const mergeAfter = scene.isMergeInProgress();
        scene.run({ args: ['--abort'] });
        return { scene, res, mergeAfter };
      });

      then('it stops on the conflict, exit 2, names the path, and leaves the merge open', () => {
        expect(result.res.code).toEqual(2);
        expect(result.res.stdout).toContain('✋ ConstraintError: the merge stopped on conflicts');
        expect(result.res.stdout).toContain('│  └─ paths\n   │     └─ reef.md');
        expect(result.res.stdout).toContain('rhx git.branch.merge.pr --abort');
        expect(result.res.stderr).toContain('the merge stopped on conflicts');
        expect(result.mergeAfter).toEqual(true);
        expect(result.scene.asSnap(result.res.stdout)).toMatchSnapshot();
      });
    });
  });

  given('[case6] a local edit on a path the pr touches', () => {
    when('[t0] apply with no --unstaged', () => {
      const result = useBeforeAll(async () => {
        const scene = genScene({ slug: 'git-branch-merge-pr-dirty' });
        fs.writeFileSync(path.join(scene.cwd, 'reef.md'), 'ONE\ntwo\nthree\nfour\nfive\n');
        const res = scene.run({ args: ['--pr', '42', '--mode', 'apply'] });
        return {
          scene,
          res,
          worktree: fs.readFileSync(path.join(scene.cwd, 'reef.md'), 'utf-8'),
        };
      });

      then('git refuses to begin: exit 2, git named, the edit kept, naught merged', () => {
        expect(result.res.code).toEqual(2);
        expect(result.res.stdout).toContain(
          '✋ ConstraintError: git refused to begin the merge; naught changed',
        );
        expect(result.res.stdout).toContain('fix: rerun with --unstaged aside');
        expect(result.res.stderr).toContain('git refused to begin the merge');
        expect(result.worktree).toEqual('ONE\ntwo\nthree\nfour\nfive\n');
        expect(result.scene.isMergeInProgress()).toEqual(false);
        expect(result.scene.asSnap(result.res.stdout)).toMatchSnapshot();
      });
    });

    when('[t1] apply with --unstaged aside', () => {
      const result = useBeforeAll(async () => {
        const scene = genScene({ slug: 'git-branch-merge-pr-aside' });
        fs.writeFileSync(path.join(scene.cwd, 'reef.md'), 'ONE\ntwo\nthree\nfour\nfive\n');
        const res = scene.run({ args: ['--pr', '42', '--mode', 'apply', '--unstaged', 'aside'] });
        return {
          scene,
          res,
          staged: gitq({ cwd: scene.cwd, args: ['show', ':reef.md'] }),
          worktree: fs.readFileSync(path.join(scene.cwd, 'reef.md'), 'utf-8'),
          patchLeft: fs.existsSync(path.join(scene.gitDir, 'merge.pr.42.aside.patch')),
        };
      });

      then('it sets the edit aside, merges, and puts the edit back, exit 0', () => {
        expect(result.res.code).toEqual(0);
        expect(result.res.stdout).toContain('├─ set aside: 1 local edit(s)');
        expect(result.res.stdout).toContain('├─ restored: 1 local edit(s)');
        expect(result.res.stdout).toContain('merged into the index; commit owed');
        expect(result.scene.asSnap(result.res.stdout)).toMatchSnapshot();
      });

      then('the index has the pr alone; the worktree has the pr plus the local edit', () => {
        expect(result.staged).toEqual('one\ntwo\nthree\nfour\nFIVE');
        expect(result.worktree).toEqual('ONE\ntwo\nthree\nfour\nFIVE\n');
        expect(result.patchLeft).toEqual(false);
      });
    });

    // .why = the reset is what keeps the local edit out of the merge commit; a failed reset
    //        must never read as `restored`, or the next commit sweeps the edit in
    when('[t2] apply with --unstaged aside, and a git that cannot reset', () => {
      const result = useBeforeAll(async () => {
        const scene = genScene({ slug: 'git-branch-merge-pr-aside-reset-fault' });
        fs.writeFileSync(path.join(scene.cwd, 'reef.md'), 'ONE\ntwo\nthree\nfour\nfive\n');
        const gitReal = spawnSync('bash', ['-c', 'command -v git'], { encoding: 'utf-8' }).stdout.trim();
        if (!gitReal) throw new Error('fixture: no git on PATH to wrap');
        fs.writeFileSync(
          path.join(scene.gitDir, 'stub-bin', 'git'),
          [
            '#!/usr/bin/env bash',
            'if [[ "${1:-}" == "reset" ]]; then echo "fatal: index.lock is busy" >&2; exit 128; fi',
            `exec "${gitReal}" "$@"`,
            '',
          ].join('\n'),
          { mode: 0o755 },
        );
        const res = scene.run({ args: ['--pr', '42', '--mode', 'apply', '--unstaged', 'aside'] });
        return {
          scene,
          res,
          patchLeft: fs.existsSync(path.join(scene.gitDir, 'merge.pr.42.aside.patch')),
        };
      });

      then('it names the staged edit as a malfunction, exit 2, on both streams, and keeps the patch', () => {
        expect(result.res.code).toEqual(2);
        expect(result.res.stdout).not.toContain('restored:');
        expect(result.res.stdout).toContain('git could not unstage them; unstage them before the commit');
        expect(result.res.stderr).toContain('git could not unstage them');
        expect(result.patchLeft).toEqual(true);
        expect(result.scene.asSnap(result.res.stdout)).toMatchSnapshot();
      });
    });
  });

  given('[case8] --abort, with and without a stopped merge', () => {
    when('[t0] no merge is in progress', () => {
      then('it refuses as a constraint, exit 2, on both streams', () => {
        const scene = genScene({ slug: 'git-branch-merge-pr-abort-none' });
        const res = scene.run({ args: ['--abort'] });
        expect(res.code).toEqual(2);
        expect(res.stdout).toContain(
          '✋ ConstraintError: no merge is in progress; naught to abort',
        );
        expect(res.stderr).toEqual(res.stdout);
        expect(res.stdout).toMatchSnapshot();
      });
    });

    when('[t1] a stopped merge, with local edits set aside', () => {
      then(
        'it aborts, names the aside patch and the restore, and never claims the branch is whole',
        () => {
          const scene = genScene({
            slug: 'git-branch-merge-pr-abort-aside',
            localCommit: true,
          });
          fs.writeFileSync(path.join(scene.cwd, 'reef.md'), 'ONE\ntwo\nthree\nfour\nfive!\n');
          const stopped = scene.run({
            args: ['--pr', '42', '--mode', 'apply', '--unstaged', 'aside'],
          });
          expect(stopped.code).toEqual(2);
          // the conflict frame, with edits set aside, names the restore owed after the commit
          expect(stopped.stdout).toContain(
            're-apply the set-aside edits after the commit: rhx git.branch.merge.pr --pr 42 --restore',
          );
          expect(scene.asSnap(stopped.stdout)).toMatchSnapshot();
          const res = scene.run({ args: ['--abort'] });
          expect(res.code).toEqual(0);
          expect(res.stdout).toContain('local edits are still set aside');
          expect(res.stdout).not.toContain('the branch is back where it was');
          expect(res.stdout).toContain('rhx git.branch.merge.pr --pr 42 --restore');
          expect(scene.isMergeInProgress()).toEqual(false);
          expect(scene.asSnap(res.stdout)).toMatchSnapshot();
        },
      );
    });

    // .why = a stopped merge that git cannot abort must say so loud, never claim the branch is back
    when('[t2] a stopped merge, and a git that cannot abort it', () => {
      then('it names the fault as a malfunction, exit 1, on both streams', () => {
        const scene = genScene({
          slug: 'git-branch-merge-pr-abort-fault',
          localCommit: true,
        });
        const stopped = scene.run({ args: ['--pr', '42', '--mode', 'apply'] });
        expect(stopped.code).toEqual(2);
        const gitReal = spawnSync('bash', ['-c', 'command -v git'], {
          encoding: 'utf-8', // node api param name
        }).stdout.trim();
        if (!gitReal) throw new Error('fixture: no git on PATH to wrap');
        fs.writeFileSync(
          path.join(scene.gitDir, 'stub-bin', 'git'),
          [
            '#!/usr/bin/env bash',
            'if [[ "${1:-} ${2:-}" == "merge --abort" ]]; then echo "fatal: index.lock is busy" >&2; exit 128; fi',
            `exec "${gitReal}" "$@"`,
            '',
          ].join('\n'),
          { mode: 0o755 },
        );
        const res = scene.run({ args: ['--abort'] });
        expect(res.code).toEqual(1);
        expect(res.stdout).toContain('💥 MalfunctionError: git could not abort the merge');
        expect(res.stdout).toContain('fatal: index.lock is busy');
        expect(res.stdout).not.toContain('merge aborted');
        expect(res.stderr).toEqual(res.stdout);
        expect(scene.isMergeInProgress()).toEqual(true);
        expect(scene.asSnap(res.stdout)).toMatchSnapshot();
      });
    });

    // .why = restore reads the index before it writes; a failed read must halt before any write
    when('[t3] edits set aside, and a git that cannot read the index at restore', () => {
      then('it names the read fault as a malfunction, and keeps the patch', () => {
        const scene = genScene({
          slug: 'git-branch-merge-pr-restore-fault',
          localCommit: true,
        });
        fs.writeFileSync(path.join(scene.cwd, 'reef.md'), 'ONE\ntwo\nthree\nfour\nfive!\n');
        const stopped = scene.run({
          args: ['--pr', '42', '--mode', 'apply', '--unstaged', 'aside'],
        });
        expect(stopped.code).toEqual(2);
        expect(scene.run({ args: ['--abort'] }).code).toEqual(0);
        const gitReal = spawnSync('bash', ['-c', 'command -v git'], {
          encoding: 'utf-8', // node api param name
        }).stdout.trim();
        if (!gitReal) throw new Error('fixture: no git on PATH to wrap');
        fs.writeFileSync(
          path.join(scene.gitDir, 'stub-bin', 'git'),
          [
            '#!/usr/bin/env bash',
            'if [[ "${1:-}" == "write-tree" ]]; then echo "fatal: index file corrupt" >&2; exit 128; fi',
            `exec "${gitReal}" "$@"`,
            '',
          ].join('\n'),
          { mode: 0o755 },
        );
        const res = scene.run({ args: ['--pr', '42', '--restore'] });
        expect(res.code).toEqual(1);
        expect(res.stdout).toContain('💥 MalfunctionError');
        expect(res.stdout).toContain('fatal: index file corrupt');
        expect(res.stderr).toEqual(res.stdout);
        expect(
          fs.existsSync(path.join(scene.gitDir, 'merge.pr.42.aside.patch')),
        ).toEqual(true);
        expect(scene.asSnap(res.stdout)).toMatchSnapshot();
      });
    });
  });

  given('[case9] a cwd outside a git repo', () => {
    when('[t0] each entry runs: a merge, a restore, an abort', () => {
      then('each refuses as a constraint, exit 2, on both streams, never a raw git fatal', () => {
        const outside = genTempDir({ slug: 'git-branch-merge-pr-outside' });
        const renders = [['--pr', '42'], ['--pr', '42', '--restore'], ['--abort']].map((args) => {
          const res = spawnSync('bash', [SKILL, ...args], { cwd: outside });
          expect(res.status).toEqual(2);
          expect(res.stdout.toString()).toContain('✋ ConstraintError: not inside a git repo');
          expect(res.stdout.toString()).not.toContain('fatal:');
          expect(res.stderr.toString()).toEqual(res.stdout.toString());
          return { args: args.join(' '), stdout: res.stdout.toString().split(outside).join('<temp>') };
        });
        expect(renders).toMatchSnapshot();
      });
    });
  });

  given('[case7] an aside patch left on disk that no longer fits the tree', () => {
    when('[t0] --restore', () => {
      then(
        'it refuses as a constraint, exit 2, on both streams, and keeps the patch',
        () => {
          const scene = genScene({ slug: 'git-branch-merge-pr-restore-misfit' });
          // a hunk whose context line the tree never had: it cannot apply, 3-way or not
          const patch = path.join(scene.gitDir, 'merge.pr.42.aside.patch');
          fs.writeFileSync(
            patch,
            [
              'diff --git a/reef.md b/reef.md',
              '--- a/reef.md',
              '+++ b/reef.md',
              '@@ -1,2 +1,2 @@',
              '-a wave the reef never had',
              '+a wave set aside',
              ' two',
              '',
            ].join('\n'),
          );
          const res = scene.run({ args: ['--pr', '42', '--restore'] });
          expect(res.code).toEqual(2);
          expect(res.stdout).toContain(
            '✋ ConstraintError: the local edits in the aside patch did not re-apply',
          );
          expect(res.stderr).toEqual(res.stdout);
          expect(fs.existsSync(patch)).toEqual(true);
          expect(
            fs.readFileSync(path.join(scene.cwd, 'reef.md'), 'utf-8'),
          ).toEqual('one\ntwo\nthree\nfour\nfive\n');
          expect(scene.asSnap(res.stdout)).toMatchSnapshot();
        },
      );
    });

    // .why = a failed reset leaves the edits staged; `restored` there would let a commit sweep them in
    when('[t1] --restore of a patch that fits, with a git that cannot reset', () => {
      then(
        'it names the staged edit as a malfunction, exit 1, on both streams, and keeps the patch',
        () => {
          const scene = genScene({ slug: 'git-branch-merge-pr-restore-reset-fault' });
          const patch = path.join(scene.gitDir, 'merge.pr.42.aside.patch');
          fs.writeFileSync(
            patch,
            [
              'diff --git a/reef.md b/reef.md',
              '--- a/reef.md',
              '+++ b/reef.md',
              '@@ -1,2 +1,2 @@',
              '-one',
              '+ONE',
              ' two',
              '',
            ].join('\n'),
          );
          const gitReal = spawnSync('bash', ['-c', 'command -v git'], { encoding: 'utf-8' }).stdout.trim();
          if (!gitReal) throw new Error('fixture: no git on PATH to wrap');
          fs.writeFileSync(
            path.join(scene.gitDir, 'stub-bin', 'git'),
            [
              '#!/usr/bin/env bash',
              'if [[ "${1:-}" == "reset" ]]; then echo "fatal: index.lock is busy" >&2; exit 128; fi',
              `exec "${gitReal}" "$@"`,
              '',
            ].join('\n'),
            { mode: 0o755 },
          );
          const res = scene.run({ args: ['--pr', '42', '--restore'] });
          expect(res.code).toEqual(1);
          expect(res.stdout).not.toContain('restored');
          expect(res.stdout).toContain(
            '💥 MalfunctionError: the local edits re-applied, but git could not unstage them',
          );
          expect(res.stderr).toEqual(res.stdout);
          expect(fs.existsSync(patch)).toEqual(true);
          expect(scene.asSnap(res.stdout)).toMatchSnapshot();
        },
      );
    });

    when('[t2] --restore of a patch that fits', () => {
      then(
        'it re-applies the local edits unstaged, removes the patch, and says restored, exit 0',
        () => {
          const scene = genScene({ slug: 'git-branch-merge-pr-restore-fits' });
          const patch = path.join(scene.gitDir, 'merge.pr.42.aside.patch');
          fs.writeFileSync(
            patch,
            [
              'diff --git a/reef.md b/reef.md',
              '--- a/reef.md',
              '+++ b/reef.md',
              '@@ -1,2 +1,2 @@',
              '-one',
              '+ONE',
              ' two',
              '',
            ].join('\n'),
          );
          const res = scene.run({ args: ['--pr', '42', '--restore'] });
          expect(res.code).toEqual(0);
          expect(res.stdout).toContain('restored');
          expect(
            fs.readFileSync(path.join(scene.cwd, 'reef.md'), 'utf-8'),
          ).toEqual('ONE\ntwo\nthree\nfour\nfive\n');
          expect(gitq({ cwd: scene.cwd, args: ['diff', '--cached', '--name-only'] })).toEqual('');
          expect(fs.existsSync(patch)).toEqual(false);
          expect(scene.asSnap(res.stdout)).toMatchSnapshot();
        },
      );
    });
  });

  given.runIf(isLiveTargeted({ mechanism: 'github' }))(
    '[case10] the real github answers `gh pr view` (TEST_LIVE=github)',
    () => {
      when('[t0] plan for a merged pr whose head this repo never fetched', () => {
        const res = useThen('the skill reads the real pr head', () => {
          // a repo whose origin is this public repo, with no remote refs fetched
          const cwd = genTempDir({ slug: 'git-branch-merge-pr-live', git: true });
          fs.writeFileSync(path.join(cwd, 'reef.md'), 'one\n');
          gitq({ cwd, args: ['add', 'reef.md'] });
          gitq({ cwd, args: ['commit', '-qm', 'init'] });
          gitq({ cwd, args: ['checkout', '-qb', 'turtle/build-on'] });
          gitq({
            cwd,
            args: ['remote', 'add', 'origin', 'https://github.com/ehmpathy/rhachet-roles-ehmpathy.git'],
          });

          // the real gh, with the ehmpath test token alone: no host login decides the read
          const ghConfigDir = genTempDir({ slug: 'git-branch-merge-pr-live-gh' });
          const env: NodeJS.ProcessEnv = {
            ...process.env,
            GH_TOKEN: getLiveGithubToken(),
            GH_CONFIG_DIR: ghConfigDir,
            GH_PAGER: '',
          };
          delete env.GITHUB_TOKEN;
          const result = spawnSync('bash', [SKILL, '--pr', '1180'], {
            cwd,
            env,
            encoding: 'utf-8', // node api param name
          });
          return { code: result.status, stdout: result.stdout ?? '', stderr: result.stderr ?? '' };
        });

        then('it parses the real head: a ref and a 40-hex oid', () => {
          expect(res.stdout).toMatch(/✋ ConstraintError: origin\/\S+ lags pr #1180's head/);
          expect(res.stdout).toMatch(/├─ github: [0-9a-f]{40}\n/);
        });

        // the live render, with the real head oid and the temp paths masked: pr #1180 is merged,
        // so its head ref is fixed, and the temp repo never fetches, so `local:` is always absent
        then('the live refusal matches snapshot', () => {
          expect(
            res.stdout
              .replace(/[0-9a-f]{40}/g, '<head-oid>')
              .replace(/\/\S*git-branch-merge-pr-live[^\s/]*/g, '<cwd>'),
          ).toMatchSnapshot();
        });

        then('it refuses the stale local ref with exit 2, never a malfunction', () => {
          expect(res.code).toEqual(2);
          expect(res.stdout).not.toContain('MalfunctionError');
          expect(res.stdout).toContain('├─ local:  absent');
        });
      });
    },
  );
});
