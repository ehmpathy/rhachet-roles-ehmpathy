import { spawnSync } from 'child_process';
import * as path from 'path';
import { given, then, useThen, when } from 'test-fns';

/**
 * .what = integration tests for pretooluse.forbid-raw-pnpm-install.sh
 * .why = a raw `pnpm install` that reaches the permission modal parks a crew until a human
 *        answers. the hook refuses it on every attempt and names git.package.install, so
 *        these cases pin the refusal, its fix, its repeat, and the commands it must pass
 */
describe('pretooluse.forbid-raw-pnpm-install.sh', () => {
  const hookPath = path.join(
    __dirname,
    'pretooluse.forbid-raw-pnpm-install.sh',
  );

  // run the hook against a raw stdin payload, as claude code does
  const runHook = (input: {
    stdin: string;
  }): { stdout: string; stderr: string; exitCode: number } => {
    const result = spawnSync('bash', [hookPath], {
      encoding: 'utf-8',
      input: input.stdin,
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    return {
      stdout: result.stdout ?? '',
      stderr: result.stderr ?? '',
      exitCode: result.status ?? 1,
    };
  };

  // the stdin payload claude code hands a PreToolUse Bash hook
  const genPayload = (input: { command?: string }): string =>
    JSON.stringify({
      tool_name: 'Bash',
      tool_input: input.command === undefined ? {} : { command: input.command },
    });

  given('[case1] a raw pnpm install', () => {
    when('[t0] the bot runs `pnpm install`', () => {
      const result = useThen('the hook runs', () =>
        runHook({ stdin: genPayload({ command: 'pnpm install' }) }),
      );

      then('it refuses, exit 2', () => {
        expect(result.exitCode).toEqual(2);
      });

      then('it names git.package.install as the fix', () => {
        expect(result.stderr).toContain(
          '✋ ConstraintError: a raw pnpm install is forbidden; run git.package.install',
        );
        expect(result.stderr).toContain('├─ blocked: pnpm install');
        expect(result.stderr).toContain(
          'rhx git.package.install --mode apply ',
        );
        expect(result.stderr).toContain(
          'rhx git.package.install --mode apply --lock refresh ',
        );
      });

      then('it never offers a retry of the raw command', () => {
        expect(result.stderr).not.toContain('retry it unchanged');
        expect(result.stderr).toContain('a retry of it is refused again');
      });

      then('the refusal goes to stderr alone, and matches its snapshot', () => {
        expect(result.stdout).toEqual('');
        expect(result.stderr).toMatchSnapshot();
      });
    });

    when('[t1] the bot retries `pnpm install` unchanged', () => {
      // the retry is what reached the modal before: it must meet the same refusal
      const attempts = useThen('the hook runs twice', () => ({
        first: runHook({ stdin: genPayload({ command: 'pnpm install' }) }),
        second: runHook({ stdin: genPayload({ command: 'pnpm install' }) }),
      }));

      then(
        'the second attempt is refused as the first, with no ask hand-off',
        () => {
          expect(attempts.first.exitCode).toEqual(2);
          expect(attempts.second.exitCode).toEqual(2);
          expect(attempts.second.stdout).not.toContain('permissionDecision');
          expect(attempts.second.stderr).toEqual(attempts.first.stderr);
        },
      );
    });

    // each head and lead a crew types; every one is the same raw install
    const RAW_INSTALLS = [
      'pnpm i',
      'pnpm install --frozen-lockfile',
      'pnpm install --no-frozen-lockfile',
      'pnpm -r install',
      'pnpm -C packages/app install',
      'CI=1 pnpm install',
      'npx pnpm install',
      'corepack pnpm install',
      './node_modules/.bin/pnpm install',
      'cd app && pnpm install',
      'pnpm install && npm run build',
      'git pull; pnpm i',
    ];
    RAW_INSTALLS.forEach((command) => {
      when(`[t2] the bot runs \`${command}\``, () => {
        then('it refuses, and names git.package.install', () => {
          const result = runHook({ stdin: genPayload({ command }) });
          expect(result.exitCode).toEqual(2);
          expect(result.stderr).toContain(
            'rhx git.package.install --mode apply',
          );
        });
      });
    });
  });

  given('[case2] a raw pnpm install that names a package', () => {
    when('[t0] the bot runs `pnpm install zod`', () => {
      const result = useThen('the hook runs', () =>
        runHook({ stdin: genPayload({ command: 'pnpm install zod' }) }),
      );

      then(
        'it refuses, and names set.package.install first, then the install verb',
        () => {
          expect(result.exitCode).toEqual(2);
          expect(result.stderr).toContain('├─ fix: to add a package, run');
          expect(result.stderr).toContain(
            'rhx set.package.install --package <name>',
          );
          expect(result.stderr).toContain(
            'rhx git.package.install --mode apply',
          );
        },
      );

      then('the refusal matches its snapshot', () => {
        expect(result.stderr).toMatchSnapshot();
      });
    });
  });

  given('[case3] commands that are no raw install', () => {
    // the positive controls: each shares a word with a raw install, and each must pass
    const PASSES = [
      'rhx git.package.install --mode apply',
      'rhx git.package.install --mode apply --lock refresh --store tree --birth',
      'pnpm run build',
      'pnpm test',
      'pnpm add zod',
      'pnpm installer',
      'echo pnpm install',
      'npm ci',
      'ls',
    ];
    PASSES.forEach((command) => {
      when(`[t0] the bot runs \`${command}\``, () => {
        then('it passes, and says naught', () => {
          const result = runHook({ stdin: genPayload({ command }) });
          expect(result.exitCode).toEqual(0);
          expect(result.stdout).toEqual('');
          expect(result.stderr).toEqual('');
        });
      });
    });
  });

  given('[case4] a payload with no command to read', () => {
    when('[t0] the command key is absent', () => {
      then('it passes', () => {
        const result = runHook({ stdin: genPayload({}) });
        expect(result.exitCode).toEqual(0);
      });
    });

    when('[t1] stdin is empty', () => {
      then('it blocks, and names the cause', () => {
        const result = runHook({ stdin: '' });
        expect(result.exitCode).toEqual(2);
        expect(result.stderr).toContain('stdin');
      });
    });
  });
});
