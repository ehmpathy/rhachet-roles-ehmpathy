import { spawnSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import { genTempDir, given, then, useBeforeAll, when } from 'test-fns';

/**
 * .what = clamps the pre-commit lock that halts every commit while the timestamps hook differs
 *         from the practice's copy
 * .why  = the timestamps hook takes zero exemptions; an edit that softens it would let a leak
 *         back in, so the lock must refuse an edit on disk, an edit left in the index, and an
 *         absent hook, and must halt as a malfunction (never "changed") when the index is unreadable
 * .note = the lock reads the hook beside its own path ($0), so each scene copies the real hook
 *         and the real lock into a temp repo's .husky/
 */
describe('check.timestamps.lock.sh', () => {
  const huskyDir = path.join(__dirname, '../../.husky');

  /**
   * .what = a temp repo with the real hook and lock in .husky/, the hook staged as is
   */
  const genScene = (input: { slug: string }) => {
    const cwd = genTempDir({ slug: input.slug, git: true });
    const sceneHusky = path.join(cwd, '.husky');
    fs.mkdirSync(sceneHusky, { recursive: true });
    ['check.timestamps.sh', 'check.timestamps.lock.sh'].forEach((name) =>
      fs.copyFileSync(path.join(huskyDir, name), path.join(sceneHusky, name)),
    );
    const added = spawnSync('git', ['add', '.husky/check.timestamps.sh'], { cwd });
    if (added.status !== 0)
      throw new Error(`fixture git add failed: ${added.stderr}`);
    const hook = path.join(sceneHusky, 'check.timestamps.sh');
    const run = (opts?: { env?: NodeJS.ProcessEnv }) => {
      const result = spawnSync('bash', [path.join(sceneHusky, 'check.timestamps.lock.sh')], {
        cwd,
        env: opts?.env ?? process.env,
        encoding: 'utf-8', // node api param name
        stdio: ['pipe', 'pipe', 'pipe'],
      });
      return {
        stdout: result.stdout ?? '',
        stderr: result.stderr ?? '',
        exitCode: result.status ?? 1,
      };
    };
    return { cwd, hook, run };
  };

  given('[case1] the hook as the practice declared it, on disk and in the index', () => {
    when('[t0] the lock runs', () => {
      then('it passes silently', () => {
        const scene = genScene({ slug: 'check-timestamps-lock-intact' });
        const result = scene.run();
        expect(result.exitCode).toBe(0);
        expect(result.stdout).toEqual('');
        expect(result.stderr).toEqual('');
      });
    });
  });

  given('[case2] the hook was edited on disk', () => {
    when('[t0] the lock runs', () => {
      const result = useBeforeAll(async () => {
        const scene = genScene({ slug: 'check-timestamps-lock-disk' });
        fs.appendFileSync(scene.hook, '\n# an exemption for the reef\n');
        return scene.run();
      });

      then('it halts as a constraint on stderr, exit 2, and names the disk copy', () => {
        expect(result.exitCode).toBe(2);
        expect(result.stderr).toContain(
          '✋ ConstraintError: .husky/check.timestamps.sh was changed',
        );
        expect(result.stderr).toMatch(/├─ found: [0-9a-f]{40} \(on disk\)/);
        expect(result.stderr).toContain('└─ fix: npx declapract apply --practice husky');
        expect(result.stdout).toEqual('');
        expect(result.stderr).toMatchSnapshot();
      });
    });
  });

  given('[case3] an edit was staged, then reverted on disk', () => {
    when('[t0] the lock runs', () => {
      const result = useBeforeAll(async () => {
        const scene = genScene({ slug: 'check-timestamps-lock-index' });
        const original = fs.readFileSync(scene.hook, 'utf-8');
        fs.appendFileSync(scene.hook, '\n# an exemption for the reef\n');
        spawnSync('git', ['add', '.husky/check.timestamps.sh'], { cwd: scene.cwd });
        fs.writeFileSync(scene.hook, original);
        return scene.run();
      });

      then('it halts, exit 2, and names the index copy: the edit would still commit', () => {
        expect(result.exitCode).toBe(2);
        expect(result.stderr).toMatch(/├─ found: [0-9a-f]{40} \(in the index\)/);
        expect(result.stderr).toMatchSnapshot();
      });
    });
  });

  given('[case4] the hook is absent', () => {
    when('[t0] the lock runs', () => {
      then('it halts, exit 2, and names it absent', () => {
        const scene = genScene({ slug: 'check-timestamps-lock-absent' });
        fs.rmSync(scene.hook);
        const result = scene.run();
        expect(result.exitCode).toBe(2);
        expect(result.stderr).toContain('├─ found: absent (on disk)');
        expect(result.stderr).toMatchSnapshot();
      });
    });
  });

  given('[case5] the git index cannot be read', () => {
    when('[t0] the lock runs', () => {
      const result = useBeforeAll(async () => {
        const scene = genScene({ slug: 'check-timestamps-lock-unreadable' });
        fs.writeFileSync(path.join(scene.cwd, '.git', 'index'), 'not an index\n');
        return scene.run();
      });

      then('it halts as a malfunction, exit 1, and never says the hook was changed', () => {
        expect(result.exitCode).toBe(1);
        expect(result.stderr).toContain(
          '💥 MalfunctionError: the git index is unreadable',
        );
        expect(result.stderr).not.toContain('was changed');
        expect(result.stderr.slice(result.stderr.indexOf('💥'))).toMatchSnapshot();
      });
    });
  });

  given('[case6] git cannot hash the hook on disk', () => {
    when('[t0] the lock runs', () => {
      const result = useBeforeAll(async () => {
        const scene = genScene({ slug: 'check-timestamps-lock-hash-fault' });
        // a git on PATH that refuses hash-object, as a broken object database would
        const binDir = genTempDir({ slug: 'check-timestamps-lock-git-stub' });
        const gitReal = spawnSync('bash', ['-c', 'command -v git']).stdout.toString().trim();
        if (!gitReal) throw new Error('fixture: no git on PATH to wrap');
        fs.writeFileSync(
          path.join(binDir, 'git'),
          `#!/usr/bin/env bash\n[[ "\${1:-}" == "hash-object" ]] && { echo "fatal: unable to hash" >&2; exit 128; }\nexec "${gitReal}" "$@"\n`,
          { mode: 0o755 },
        );
        return scene.run({
          env: { ...process.env, PATH: `${binDir}${path.delimiter}${process.env.PATH ?? ''}` },
        });
      });

      then('it halts as a malfunction, exit 1, and never says the hook was changed', () => {
        expect(result.exitCode).toBe(1);
        expect(result.stderr).toContain(
          '💥 MalfunctionError: git could not hash .husky/check.timestamps.sh on disk',
        );
        expect(result.stderr).not.toContain('was changed');
        expect(result.stderr).toMatchSnapshot();
      });
    });
  });
});
