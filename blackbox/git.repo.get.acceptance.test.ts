import { spawnSync } from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

import { given, then, useBeforeAll, useThen, when } from 'test-fns';

import { configureTestGitUser } from '@src/.test/configureTestGitUser';

import { genTestDir } from './.test/invokeHook';

/**
 * .what = acceptance tests for `rhx git.repo.get`, run via rhachet against the linked role
 * .why = vision case=9: `--limit` bounds a list, `--ignored include` lets gitignored scratch in
 *        (never node_modules), and a list past the pipe buffer never dies with exit 141.
 *        the integration suite runs the shell entrypoint direct; only this file proves the
 *        crew's road: rhachet finds the verb by name and each of those stays true through it
 * .note = HOME points at a temp dir whose `git/` has the one fixture repo, so the verb reads
 *         no repo of the runner's own; gh is pinned to no credential, so the cloud path stays
 *         shut (rule.require.hermetic-tests)
 */

const runGit = (input: { cwd: string; args: string[] }): void => {
  const result = spawnSync('git', input.args, {
    cwd: input.cwd,
    encoding: 'utf-8', // node api param name
  });
  if (result.status !== 0)
    throw new Error(
      `fixture git ${input.args.join(' ')} failed in ${input.cwd} (exit ${result.status}): ${result.stderr}`,
    );
};

/**
 * .what = a HOME with `git/testorg/reef` cloned and one worktree `feat/tide`, whose tree has
 *         25 untracked files, 3000 long-named files past the pipe buffer, a gitignored
 *         scratch note, and an ignored node_modules
 */
const genHomeWithReef = (): { home: string; worktree: string } => {
  const home = fs.realpathSync(
    fs.mkdtempSync(path.join(os.tmpdir(), 'git-repo-get-acceptance-')),
  );
  const repo = path.join(home, 'git', 'testorg', 'reef');
  fs.mkdirSync(path.join(repo, 'src'), { recursive: true });
  fs.writeFileSync(path.join(repo, 'README.md'), '# reef\n');
  fs.writeFileSync(
    path.join(repo, 'src', 'index.ts'),
    'export const tide = "high";\n',
  );
  runGit({ cwd: repo, args: ['init', '-q'] });
  configureTestGitUser({ cwd: repo });
  runGit({ cwd: repo, args: ['add', '.'] });
  runGit({ cwd: repo, args: ['commit', '-q', '-m', 'initial'] });
  runGit({ cwd: repo, args: ['checkout', '-q', '-B', 'main'] });
  runGit({
    cwd: repo,
    args: ['remote', 'add', 'origin', 'https://github.com/testorg/reef.git'],
  });
  runGit({ cwd: repo, args: ['update-ref', 'refs/remotes/origin/main', 'HEAD'] });

  const worktree = path.join(home, 'git', 'testorg', '_worktrees', 'reef.feat-tide');
  runGit({ cwd: repo, args: ['worktree', 'add', '-q', '-b', 'feat/tide', worktree] });
  fs.mkdirSync(path.join(worktree, 'src', 'many'), { recursive: true });
  Array.from({ length: 25 }, (_, index) =>
    fs.writeFileSync(
      path.join(worktree, 'src', 'many', `wave${String(index).padStart(2, '0')}.ts`),
      `export const wave = ${index};\n`,
    ),
  );
  fs.mkdirSync(path.join(worktree, 'src', 'swell'), { recursive: true });
  Array.from({ length: 3000 }, (_, index) =>
    fs.writeFileSync(
      path.join(
        worktree,
        'src',
        'swell',
        `a-long-file-name-past-the-pipe-buffer-${String(index).padStart(4, '0')}.ts`,
      ),
      '',
    ),
  );
  fs.writeFileSync(path.join(worktree, '.gitignore'),'scratch.local\nnode_modules/\n');
  fs.writeFileSync(
    path.join(worktree, 'scratch.local'),
    'export const swellSymbol = "plan";\n',
  );
  fs.mkdirSync(path.join(worktree, 'node_modules', 'kelp'), { recursive: true });
  fs.writeFileSync(
    path.join(worktree, 'node_modules', 'kelp', 'index.js'),
    'export const swellSymbol = "dependency";\n',
  );
  return { home, worktree };
};

/**
 * .what = the env a crew's call runs under here: the fixture HOME, gh with no credential,
 *         and the runner's own npm cache, so npx resolves no package from the registry
 */
const asHermeticEnv = (input: { home: string }): NodeJS.ProcessEnv => {
  const ghConfigDir = path.join(input.home, '.gh-empty');
  fs.mkdirSync(ghConfigDir, { recursive: true });
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    HOME: input.home,
    GH_CONFIG_DIR: ghConfigDir,
    npm_config_cache: path.join(os.homedir(), '.npm'),
  };
  delete env.GH_TOKEN;
  delete env.GITHUB_TOKEN;
  return env;
};

/**
 * .what = run the verb the way a crew does: through rhachet, by skill name
 */
const runViaRhachet = (input: {
  dir: string;
  home: string;
  args: string[];
}): { stdout: string; stderr: string; code: number } => {
  const result = spawnSync(
    'npx',
    ['rhachet', 'run', '--skill', 'git.repo.get', ...input.args, '--refresh', 'off'],
    {
      cwd: input.dir,
      encoding: 'utf-8', // node api param name
      stdio: ['pipe', 'pipe', 'pipe'],
      env: asHermeticEnv({ home: input.home }),
      timeout: 120_000,
    },
  );
  return {
    stdout: result.stdout ?? '',
    stderr: result.stderr ?? '',
    code: result.status ?? 1,
  };
};

describe('git.repo.get, via rhachet', () => {
  given('[case1] a cloned repo with one worktree of 25 untracked files and gitignored scratch', () => {
    const scene = useBeforeAll(async () => ({
      dir: await genTestDir({ slug: 'git-repo-get-acceptance' }),
      ...genHomeWithReef(),
    }));
    const asMasked = (text: string): string => text.split(scene.home).join('<home>');

    when('[t0] files --tree --paths src/many/* --limit 3', () => {
      const result = useThen('the verb runs', async () =>
        runViaRhachet({
          dir: scene.dir,
          home: scene.home,
          args: [
            'files', '--in', 'testorg/reef', '--tree', 'feat/tide',
            '--paths', 'src/many/*', '--limit', '3',
          ],
        }),
      );
      then('it lists 3 and names the 22 left', () => {
        expect(result.code).toBe(0);
        expect(result.stdout).toContain('src/many/wave02.ts');
        expect(result.stdout).not.toContain('src/many/wave03.ts');
        expect(result.stdout).toContain('... 22 more');
        expect(asMasked(result.stdout)).toMatchSnapshot();
      });
    });

    when('[t1] lines --tree --ignored include --words swellSymbol', () => {
      const result = useThen('the verb runs', async () =>
        runViaRhachet({
          dir: scene.dir,
          home: scene.home,
          args: [
            'lines', '--in', 'testorg/reef', '--tree', 'feat/tide',
            '--ignored', 'include', '--words', 'swellSymbol',
          ],
        }),
      );
      then('it searches the gitignored scratch note, never node_modules', () => {
        expect(result.code).toBe(0);
        expect(result.stdout).toContain('scratch.local');
        expect(result.stdout).not.toContain('node_modules');
        expect(asMasked(result.stdout)).toMatchSnapshot();
      });
    });

    when('[t2] files --limit 0', () => {
      const result = useThen('the verb runs', async () =>
        runViaRhachet({
          dir: scene.dir,
          home: scene.home,
          args: ['files', '--in', 'testorg/reef', '--limit', '0'],
        }),
      );
      then('it refuses, exit 2, and names the valid values', () => {
        expect(result.code).toBe(2);
        expect(result.stdout).toContain(
          "--limit must be a positive whole number of at most 18 digits, or 'all'",
        );
        expect(asMasked(result.stdout)).toMatchSnapshot();
      });
    });

    // .why = the cap once piped a list larger than the pipe buffer into head, so a healthy
    //        read died with exit 141 past ~20 entries. the list here outgrows that buffer
    when('[t3] files --tree over a list larger than the pipe buffer, default cap', () => {
      const result = useThen('the verb runs', async () =>
        runViaRhachet({
          dir: scene.dir,
          home: scene.home,
          args: [
            'files', '--in', 'testorg/reef', '--tree', 'feat/tide',
            '--paths', 'src/swell/*',
          ],
        }),
      );
      then('it lists the first 20, names the rest, and exits 0, never 141', () => {
        expect({ code: result.code, stderr: result.stderr }).toEqual({
          code: 0,
          stderr: '',
        });
        expect(result.stdout).toContain(
          '... 2980 more (--limit all to see every one)',
        );
        expect(asMasked(result.stdout)).toMatchSnapshot();
      });
    });
  });
});
