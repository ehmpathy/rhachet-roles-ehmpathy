import { spawnSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import { genTempDir, given, then, useBeforeAll, when } from 'test-fns';

/**
 * .what = the git.stage.beside skill: an edit staged beside box-local edits, its halt on a merge
 *         fault, and each refusal a caller can meet
 * .why  = the index must have the edit alone, the worktree the local edits plus the edit; a merge
 *         fault must halt with the local copy kept; a refusal must name its fix, never leak git
 */
const SKILL = path.join(
  __dirname,
  '../../../.agent/repo=.this/role=any/skills/git.stage.beside.sh',
);

const genScene = (input: { slug: string }) => {
  const cwd = fs.realpathSync(genTempDir({ slug: input.slug, git: true }));
  fs.writeFileSync(path.join(cwd, 'reef.md'), 'one\ntwo\nthree\nfour\nfive\n');
  spawnSync('git', ['add', 'reef.md'], { cwd });
  spawnSync(
    'git',
    ['-c', 'user.name=Test Human', '-c', 'user.email=human@test.com', 'commit', '-qm', 'init'],
    { cwd },
  );
  // a box-local edit on the first line
  fs.writeFileSync(path.join(cwd, 'reef.md'), 'ONE\ntwo\nthree\nfour\nfive\n');
  const run = (verb: { args: string[]; cwd?: string }) => {
    const result = spawnSync('bash', [SKILL, ...verb.args], {
      cwd: verb.cwd ?? cwd,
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

/**
 * .what = replace the temp repo path in a render with a stable name, so a snapshot reads the same on any box
 */
const asSnap = (input: { text: string; cwd: string }): string =>
  input.text.split(input.cwd).join('<repo>');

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
        expect(result.begin.stdout).toMatchSnapshot();
      });
      then('the index has the edit alone', () => {
        expect(result.end.code).toEqual(0);
        expect(result.staged).toEqual('one\ntwo\nthree\nfour\nFIVE\n');
        expect(result.end.stdout).toMatchSnapshot();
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
        return { end, cwd: scene.cwd, localKept: fs.existsSync(localCopy) };
      });

      then('it halts as a malfunction on both streams, exit 1', () => {
        expect(result.end.code).toEqual(1);
        expect(result.end.stdout).toContain(
          '💥 MalfunctionError: git merge-file could not rebuild the worktree copy',
        );
        expect(result.end.stderr).toContain(
          '💥 MalfunctionError: git merge-file could not rebuild the worktree copy',
        );
        expect(asSnap({ text: result.end.stdout, cwd: result.cwd })).toMatchSnapshot();
      });
      then('the local copy is kept for a hand restore', () => {
        expect(result.localKept).toEqual(true);
      });
    });
  });

  given('[case3] each refusal a caller can meet', () => {
    const scene = useBeforeAll(async () => {
      const repo = genScene({ slug: 'git-stage-beside-refuse' });
      // an untracked file, and a second tracked file with a staged change
      fs.writeFileSync(path.join(repo.cwd, 'drift.md'), 'x\n');
      fs.writeFileSync(path.join(repo.cwd, 'kelp.md'), 'a\n');
      spawnSync('git', ['add', 'kelp.md'], { cwd: repo.cwd });
      spawnSync(
        'git',
        ['-c', 'user.name=Test Human', '-c', 'user.email=human@test.com', 'commit', '-qm', 'kelp'],
        { cwd: repo.cwd },
      );
      fs.writeFileSync(path.join(repo.cwd, 'kelp.md'), 'b\n');
      spawnSync('git', ['add', 'kelp.md'], { cwd: repo.cwd });
      const outside = fs.realpathSync(genTempDir({ slug: 'git-stage-beside-out' }));
      return { repo, outside };
    });
    const CASES: {
      title: string;
      args: string[];
      outside?: true;
      expected: string;
    }[] = [
      { title: 'an unknown argument', args: ['begin', '--reef'], expected: 'unknown argument: --reef' },
      { title: 'no verb', args: ['--path', 'reef.md'], expected: 'verb must be begin, end, or repair' },
      { title: 'no --path', args: ['begin'], expected: '--path <file> is required' },
      { title: 'a bare --path', args: ['begin', '--path'], expected: '--path <file> is required' },
      { title: 'a cwd outside a git repo', args: ['begin', '--path', 'reef.md'], outside: true, expected: 'not inside a git repo' },
      { title: 'an untracked file', args: ['begin', '--path', 'drift.md'], expected: 'drift.md is not tracked' },
      { title: 'a repair with no blob', args: ['repair', '--path', 'reef.md'], expected: '--blob <sha> is required, 40 hex chars' },
      { title: 'a repair with an absent blob', args: ['repair', '--path', 'reef.md', '--blob', 'a'.repeat(40)], expected: 'is absent' },
      { title: 'a begin on a file with staged changes', args: ['begin', '--path', 'kelp.md'], expected: 'kelp.md has staged changes' },
      { title: 'an end with no begin open', args: ['end', '--path', 'reef.md'], expected: 'no begin is open for reef.md' },
    ];
    CASES.forEach((thisCase, index) =>
      when(`[t${index}] ${thisCase.title}`, () => {
        then('it refuses, exit 2, on both streams, and names the fix', () => {
          const result = scene.repo.run({
            args: thisCase.args,
            cwd: thisCase.outside ? scene.outside : undefined,
          });
          expect(result.code).toEqual(2);
          expect(result.stdout).toContain(thisCase.expected);
          expect(result.stderr).toContain(thisCase.expected);
          expect(result.stdout).not.toContain('fatal:');
          expect(asSnap({ text: result.stdout, cwd: scene.repo.cwd })).toMatchSnapshot();
        });
      }),
    );

    when(`[t${CASES.length}] a second begin while one is open`, () => {
      then('it refuses, exit 2, and names end as the fix', () => {
        const first = scene.repo.run({ args: ['begin', '--path', 'reef.md'] });
        const second = scene.repo.run({ args: ['begin', '--path', 'reef.md'] });
        scene.repo.run({ args: ['end', '--path', 'reef.md'] });
        expect(first.code).toEqual(0);
        expect(second.code).toEqual(2);
        expect(second.stdout).toContain('a begin is already open; run end first');
        expect(second.stdout).toMatchSnapshot();
      });
    });
  });

  given('[case4] an index entry to set to a known blob', () => {
    when('[t0] repair with a blob present in the repo', () => {
      const result = useBeforeAll(async () => {
        const scene = genScene({ slug: 'git-stage-beside-repair' });
        const blob = spawnSync('git', ['hash-object', '-w', '--stdin'], {
          cwd: scene.cwd,
          input: 'one\ntwo\nthree\nfour\nWAVE\n',
          encoding: 'utf-8', // node api param name
        }).stdout.trim();
        const res = scene.run({ args: ['repair', '--path', 'reef.md', '--blob', blob] });
        const staged = spawnSync('git', ['show', ':reef.md'], {
          cwd: scene.cwd,
          encoding: 'utf-8', // node api param name
        }).stdout;
        const worktree = fs.readFileSync(path.join(scene.cwd, 'reef.md'), 'utf-8');
        return { res, blob, staged, worktree, cwd: scene.cwd };
      });

      then('it sets the index entry to the blob, exit 0', () => {
        expect(result.res.code).toEqual(0);
        expect(result.staged).toEqual('one\ntwo\nthree\nfour\nWAVE\n');
      });
      then('the worktree copy is left as it was', () => {
        expect(result.worktree).toEqual('ONE\ntwo\nthree\nfour\nfive\n');
      });
      then('the render matches snapshot', () => {
        expect(
          asSnap({ text: result.res.stdout, cwd: result.cwd }).split(result.blob).join('<blob>'),
        ).toMatchSnapshot();
      });
    });
  });

  // .why = the local copy wins an overlap (`git merge-file --ours`); only an edit on the same
  //        line as the local edit can prove it, since a disjoint pair merges alike either way
  given('[case6] a box-local edit and the staged edit on the same line', () => {
    when('[t0] begin, an edit to that line of the committed copy, then end', () => {
      const result = useBeforeAll(async () => {
        const scene = genScene({ slug: 'git-stage-beside-overlap' });
        fs.writeFileSync(path.join(scene.cwd, 'reef.md'), 'one\ntwo\nthree\nfour\nfive-LOCAL\n');
        const begin = scene.run({ args: ['begin', '--path', 'reef.md'] });
        fs.writeFileSync(path.join(scene.cwd, 'reef.md'), 'one\ntwo\nthree\nfour\nfive-EDIT\n');
        const end = scene.run({ args: ['end', '--path', 'reef.md'] });
        const staged = spawnSync('git', ['show', ':reef.md'], {
          cwd: scene.cwd,
          encoding: 'utf-8', // node api param name
        }).stdout;
        const worktree = fs.readFileSync(path.join(scene.cwd, 'reef.md'), 'utf-8');
        return { begin, end, staged, worktree, cwd: scene.cwd };
      });

      then('the index has the edit alone', () => {
        expect(result.begin.code).toEqual(0);
        expect(result.end.code).toEqual(0);
        expect(result.staged).toEqual('one\ntwo\nthree\nfour\nfive-EDIT\n');
      });
      then('the worktree keeps the local line: the local copy wins the overlap', () => {
        expect(result.worktree).toEqual('one\ntwo\nthree\nfour\nfive-LOCAL\n');
      });
      then('the end render matches snapshot', () => {
        expect(asSnap({ text: result.end.stdout, cwd: result.cwd })).toMatchSnapshot();
      });
    });
  });

  given('[case5] a human asks for help', () => {
    when('[t0] --help', () => {
      then('it prints the usage, exit 0', () => {
        const scene = genScene({ slug: 'git-stage-beside-help' });
        const res = scene.run({ args: ['--help'] });
        expect(res.code).toEqual(0);
        expect(res.stdout).toContain('usage: rhx git.stage.beside begin|end --path <file>');
        expect(res.stdout).toMatchSnapshot();
      });
    });
  });
});
