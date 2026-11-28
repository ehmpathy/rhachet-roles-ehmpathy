import { spawnSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import { genTempDir, given, then, useBeforeAll, when } from 'test-fns';

/**
 * .what = the git.stage.beside skill: an edit staged beside box-local edits, and its halt on a merge fault
 * .why  = the index must have the edit alone, the worktree the local edits plus the edit; a merge
 *         fault must halt with the local copy kept, never leave a worktree it did not rebuild
 */
const SKILL = path.join(
  __dirname,
  '../../../.agent/repo=.this/role=any/skills/git.stage.beside.sh',
);

const genScene = (input: { slug: string }) => {
  const cwd = genTempDir({ slug: input.slug, git: true });
  fs.writeFileSync(path.join(cwd, 'reef.md'), 'one\ntwo\nthree\nfour\nfive\n');
  spawnSync('git', ['add', 'reef.md'], { cwd });
  spawnSync(
    'git',
    ['-c', 'user.name=Test Human', '-c', 'user.email=human@test.com', 'commit', '-qm', 'init'],
    { cwd },
  );
  // a box-local edit on the first line
  fs.writeFileSync(path.join(cwd, 'reef.md'), 'ONE\ntwo\nthree\nfour\nfive\n');
  const run = (verb: { args: string[] }) => {
    const result = spawnSync('bash', [SKILL, ...verb.args], {
      cwd,
      encoding: 'utf-8', // node api param name
    });
    return {
      code: result.status ?? 1,
      stdout: result.stdout ?? '',
      stderr: result.stderr ?? '',
    };
  };
  const gitDir = spawnSync('git', ['rev-parse', '--absolute-git-dir'], {
    cwd,
    encoding: 'utf-8', // node api param name
  }).stdout.trim();
  return { cwd, run, gitDir };
};

describe('git.stage.beside.sh', () => {
  given('[case1] a tracked file with a box-local edit', () => {
    when('[t0] begin, an edit to the committed copy, then end', () => {
      const result = useBeforeAll(async () => {
        const scene = genScene({ slug: 'git-stage-beside-ok' });
        const begin = scene.run({ args: ['begin', '--path', 'reef.md'] });
        const exposed = fs.readFileSync(path.join(scene.cwd, 'reef.md'), 'utf-8');
        fs.writeFileSync(path.join(scene.cwd, 'reef.md'), 'one\ntwo\nthree\nfour\nFIVE\n');
        const end = scene.run({ args: ['end', '--path', 'reef.md'] });
        const staged = spawnSync('git', ['show', ':reef.md'], {
          cwd: scene.cwd,
          encoding: 'utf-8', // node api param name
        }).stdout;
        const worktree = fs.readFileSync(path.join(scene.cwd, 'reef.md'), 'utf-8');
        return { begin, exposed, end, staged, worktree };
      });

      then('begin exposes the committed copy', () => {
        expect(result.begin.code).toEqual(0);
        expect(result.exposed).toEqual('one\ntwo\nthree\nfour\nfive\n');
      });
      then('the index has the edit alone', () => {
        expect(result.end.code).toEqual(0);
        expect(result.staged).toEqual('one\ntwo\nthree\nfour\nFIVE\n');
      });
      then('the worktree has the local edit plus the edit', () => {
        expect(result.worktree).toEqual('ONE\ntwo\nthree\nfour\nFIVE\n');
      });
    });
  });

  given('[case2] a local copy that git merge-file cannot read', () => {
    when('[t0] end runs', () => {
      const result = useBeforeAll(async () => {
        const scene = genScene({ slug: 'git-stage-beside-fault' });
        scene.run({ args: ['begin', '--path', 'reef.md'] });
        fs.writeFileSync(path.join(scene.cwd, 'reef.md'), 'one\ntwo\nthree\nfour\nFIVE\n');
        const localCopy = path.join(scene.gitDir, 'stage.beside.reef.md.local');
        fs.chmodSync(localCopy, 0o000);
        const end = scene.run({ args: ['end', '--path', 'reef.md'] });
        fs.chmodSync(localCopy, 0o644);
        return { end, localKept: fs.existsSync(localCopy) };
      });

      then('it halts as a malfunction on both streams, exit 1', () => {
        expect(result.end.code).toEqual(1);
        expect(result.end.stdout).toContain(
          '💥 MalfunctionError: git merge-file could not rebuild the worktree copy',
        );
        expect(result.end.stderr).toContain(
          '💥 MalfunctionError: git merge-file could not rebuild the worktree copy',
        );
      });
      then('the local copy is kept for a hand restore', () => {
        expect(result.localKept).toEqual(true);
      });
    });
  });
});
