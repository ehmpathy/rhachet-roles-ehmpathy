import { spawnSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import { genTempDir, given, then, useBeforeAll, when } from 'test-fns';

/**
 * .what = clamps the pre-commit hook that halts a staged file with a secret key shape
 * .why  = a key committed once ships to every clone, forever; the hook is the one gate before
 *         the commit, so its verdicts, and its promise never to echo the key, are pinned here
 * .note = the hook lives in .husky/, which jest does not scan, so its test lives here. each key
 *         below is built at run time, so this file itself never carries a key shape the hook
 *         would halt on
 */
describe('check.secrets.sh', () => {
  const hookPath = path.join(__dirname, '../../.husky/check.secrets.sh');

  // fake keys, assembled so no literal shape sits in this file
  const KEY_AWS = ['AK', 'IA', 'REEF'.repeat(4)].join('');
  const KEY_GITHUB = ['gh', 'p_', 'wave'.repeat(9)].join('');

  /**
   * .what = stage one file in a fresh repo, then run the hook there
   */
  const runHookOnStaged = (input: {
    slug: string;
    relPath: string;
    content: string;
    blobDamaged?: boolean;
    env?: NodeJS.ProcessEnv;
  }): { stdout: string; stderr: string; exitCode: number } => {
    const cwd = genTempDir({ slug: input.slug, git: true });
    fs.mkdirSync(path.dirname(path.join(cwd, input.relPath)), {
      recursive: true,
    });
    fs.writeFileSync(path.join(cwd, input.relPath), input.content);
    const added = spawnSync('git', ['add', input.relPath], { cwd });
    if (added.status !== 0)
      throw new Error(`fixture git add failed: ${added.stderr}`);

    // drop the staged blob's loose object, so git cannot read the staged content
    if (input.blobDamaged) {
      const sha = spawnSync('git', ['rev-parse', `:${input.relPath}`], {
        cwd,
        encoding: 'utf-8', // node api param name
      }).stdout.trim();
      fs.rmSync(path.join(cwd, '.git', 'objects', sha.slice(0, 2), sha.slice(2)));
    }
    const result = spawnSync('bash', [hookPath], {
      cwd,
      encoding: 'utf-8', // node api param name
      stdio: ['pipe', 'pipe', 'pipe'],
      env: { ...process.env, ...input.env },
    });
    return {
      stdout: result.stdout ?? '',
      stderr: result.stderr ?? '',
      exitCode: result.status ?? 1,
    };
  };

  given('[case1] a staged file with an aws access key id', () => {
    when('[t0] the hook runs', () => {
      const result = useBeforeAll(async () =>
        runHookOnStaged({
          slug: 'check-secrets-aws',
          relPath: 'config/reef.env',
          content: `region=us-east-1\nkey=${KEY_AWS}\n`,
        }),
      );

      then('it halts as a constraint on stderr, exit 2, and names shape, file, and line', () => {
        expect(result.exitCode).toBe(2);
        expect(result.stderr).toContain('✋ ConstraintError: a secret key shape is staged');
        expect(result.stderr).toContain('├─ shape: aws access key id');
        expect(result.stderr).toContain('└─ config/reef.env:2');
        expect(result.stdout).toEqual('');
        expect(result.stderr).toMatchSnapshot();
      });

      then('it never echoes the key', () => {
        expect(result.stderr).not.toContain(KEY_AWS);
      });
    });
  });

  given('[case2] a staged file with a github token', () => {
    when('[t0] the hook runs', () => {
      const result = useBeforeAll(async () =>
        runHookOnStaged({
          slug: 'check-secrets-github',
          relPath: 'notes/reef.md',
          content: `token: ${KEY_GITHUB}\n`,
        }),
      );

      then('it halts, exit 2, names the shape, and never echoes the token', () => {
        expect(result.exitCode).toBe(2);
        expect(result.stderr).toContain('├─ shape: github token');
        expect(result.stderr).toContain('└─ notes/reef.md:1');
        expect(result.stderr).not.toContain(KEY_GITHUB);
        expect(result.stderr).toMatchSnapshot();
      });
    });
  });

  given('[case3] a staged file with a vendor prefix inside a longer word', () => {
    when('[t0] the hook runs', () => {
      const result = useBeforeAll(async () =>
        runHookOnStaged({
          slug: 'check-secrets-edge',
          relPath: 'notes/reef.md',
          content: `the ri${'sk-'}${'wave'.repeat(6)} of a big swell\n`,
        }),
      );

      then('it passes silently: a prefix must start at a word edge', () => {
        expect(result.exitCode).toBe(0);
        expect(result.stdout).toEqual('');
        expect(result.stderr).toEqual('');
      });
    });
  });

  given('[case4] a staged file with no key shape at all', () => {
    when('[t0] the hook runs', () => {
      const result = useBeforeAll(async () =>
        runHookOnStaged({
          slug: 'check-secrets-clean',
          relPath: 'notes/reef.md',
          content: 'the reef is calm today\n',
        }),
      );

      then('it passes silently', () => {
        expect(result.exitCode).toBe(0);
        expect(result.stdout).toEqual('');
        expect(result.stderr).toEqual('');
      });
    });
  });

  given('[case5] a staged file whose blob git cannot read', () => {
    when('[t0] the hook runs', () => {
      const result = useBeforeAll(async () =>
        runHookOnStaged({
          slug: 'check-secrets-damaged',
          relPath: 'notes/reef.md',
          content: 'the reef is calm today\n',
          blobDamaged: true,
        }),
      );

      then('it halts as a malfunction on stderr, exit 1, and names the file', () => {
        expect(result.exitCode).toBe(1);
        expect(result.stderr).toContain(
          '💥 MalfunctionError: check.secrets could not read the staged blob',
        );
        expect(result.stderr).toContain('└─ notes/reef.md');
        expect(result.stdout).toEqual('');
        // the render from the hook's own header on; git's fatal line above it varies by version
        expect(result.stderr.slice(result.stderr.indexOf('💥'))).toMatchSnapshot();
      });
    });
  });

  // .why = a typo in any one shape's regex would turn that shape off with every other case
  //        green; each declared shape is pinned to a fake key it must catch, by its own name
  given('[case6] a staged file per declared key shape', () => {
    const SHAPE_CASES = [
      { shape: 'private key block', key: ['-----BEGIN ', 'RSA PRIVATE', ' KEY-----'].join('') },
      { shape: 'anthropic key', key: ['sk', '-ant-', 'wave'.repeat(6)].join('') },
      { shape: 'openai-style key', key: ['sk', '-proj-', 'wave'.repeat(6)].join('') },
      { shape: 'xai key', key: ['xa', 'i-', 'wave'.repeat(6)].join('') },
      { shape: 'fireworks key', key: ['fw', '_', 'wave'.repeat(6)].join('') },
      { shape: 'slack token', key: ['xo', 'xb-', 'reefwave1234'].join('') },
      { shape: 'stripe secret key', key: ['sk', '_live_', 'wave'.repeat(5)].join('') },
    ];
    SHAPE_CASES.forEach((each, index) =>
      when(`[t${index}] the key is a ${each.shape}`, () => {
        then('it halts, exit 2, names that shape, and never echoes the key', () => {
          const result = runHookOnStaged({
            slug: 'check-secrets-shape',
            relPath: 'notes/reef.md',
            content: `the reef\nkey ${each.key}\n`,
          });
          expect(result.exitCode).toBe(2);
          expect(result.stderr).toContain(`├─ shape: ${each.shape}`);
          expect(result.stderr).toContain('└─ notes/reef.md:2');
          expect(result.stderr).not.toContain(each.key);
          expect(result.stderr).toMatchSnapshot();
        });
      }),
    );
  });

  given('[case7] a grep that faults on the scan', () => {
    when('[t0] the hook runs', () => {
      const result = useBeforeAll(async () => {
        // a grep on PATH that faults as a bad regex does (exit 2)
        // .mock = grep, a stub that exits 2
        // .why  = the hook's patterns are fixed and valid, so the real grep never faults on them
        // .real = case1-6 run the real grep
        const binDir = genTempDir({ slug: 'check-secrets-grep-stub' });
        fs.writeFileSync(
          path.join(binDir, 'grep'),
          '#!/usr/bin/env bash\necho "grep: Unmatched ( or \\(" >&2\nexit 2\n',
          { mode: 0o755 },
        );
        return runHookOnStaged({
          slug: 'check-secrets-grep-fault',
          relPath: 'notes/reef.md',
          content: 'the reef is calm today\n',
          env: { PATH: `${binDir}${path.delimiter}${process.env.PATH ?? ''}` },
        });
      });

      then('it halts as a malfunction, exit 1: a fault never reads as a clean scan', () => {
        expect(result.exitCode).toBe(1);
        expect(result.stderr).toContain(
          '💥 MalfunctionError: check.secrets could not scan for a key shape; the commit stays blocked',
        );
        expect(result.stderr).toContain('├─ shape: aws access key id');
        expect(result.stderr).toContain('└─ file: notes/reef.md');
        expect(result.stderr.slice(result.stderr.indexOf('💥'))).toMatchSnapshot();
      });
    });
  });
});
