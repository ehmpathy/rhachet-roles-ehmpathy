import { given, then, useBeforeAll, useThen, when } from 'test-fns';

import {
  genTestDir,
  invokeHook,
  setTestRepoSettings,
} from './.test/invokeHook';

/**
 * .what = acceptance for the raw `pnpm install` refusal, on the BUILT hooks of the linked role
 * .why = a crew that retried a raw `pnpm install` met the check-permissions hand-off to the
 *        human's permission modal, and parked there. this suite runs that retry against both
 *        built hooks: check-permissions alone hands off `ask` (the gap), and the refusal hook
 *        denies both attempts, so under claude's deny > ask the call never reaches the modal
 */

// the payload claude code sends on PreToolUse for a Bash call
const genBashStdin = (input: { command: string }): string =>
  JSON.stringify({ tool_name: 'Bash', tool_input: { command: input.command } });

// run one built hook in the linked repo, with the runner's own claude settings kept out
const invokeBuiltHook = (input: {
  repo: string;
  hookName: string;
  command: string;
}) =>
  invokeHook({
    hookName: input.hookName,
    cwd: input.repo,
    env: { CLAUDE_CONFIG_DIR: undefined, HOME: '/nonexistent-home' },
    stdin: genBashStdin({ command: input.command }),
  });

describe('pretooluse.forbid-raw-pnpm-install.sh (acceptance)', () => {
  given('[case1] a crew retries a raw `pnpm install` in a linked repo', () => {
    const repo = useBeforeAll(async () => {
      const dir = await genTestDir({ slug: 'frpi-retry' });
      setTestRepoSettings({
        dir,
        settings: {
          permissions: { allow: ['Bash(rhx:*)'], deny: [], ask: [] },
        },
      });
      return { dir };
    });

    when(
      '[t0] check-permissions alone sees the attempt, then the retry',
      () => {
        const seen = useThen('it runs twice', async () => ({
          first: await invokeBuiltHook({
            repo: repo.dir,
            hookName: 'pretooluse.check-permissions.sh',
            command: 'pnpm install',
          }),
          retry: await invokeBuiltHook({
            repo: repo.dir,
            hookName: 'pretooluse.check-permissions.sh',
            command: 'pnpm install',
          }),
        }));

        then(
          'the first attempt is blocked, but the retry hands off to the modal: the gap',
          () => {
            expect(seen.first.code).toBe(2);
            expect(seen.retry.code).toBe(0);
            expect(seen.retry.stdout).toContain('"permissionDecision":"ask"');
          },
        );
      },
    );

    when('[t1] the refusal hook sees the attempt, then the retry', () => {
      const seen = useThen('it runs twice', async () => ({
        first: await invokeBuiltHook({
          repo: repo.dir,
          hookName: 'pretooluse.forbid-raw-pnpm-install.sh',
          command: 'pnpm install',
        }),
        retry: await invokeBuiltHook({
          repo: repo.dir,
          hookName: 'pretooluse.forbid-raw-pnpm-install.sh',
          command: 'pnpm install',
        }),
      }));

      then(
        'both are refused, exit 2, so deny outranks the ask and no modal shows',
        () => {
          expect(seen.first.code).toBe(2);
          expect(seen.retry.code).toBe(2);
          expect(seen.retry.stdout).not.toContain('permissionDecision');
        },
      );

      then('the refusal names git.package.install as the fix', () => {
        expect(seen.retry.stderr).toContain(
          '✋ ConstraintError: a raw pnpm install is forbidden; run git.package.install',
        );
        expect(seen.retry.stderr).toContain(
          'rhx git.package.install --mode apply',
        );
      });

      then('the refusal matches its snapshot', () => {
        expect(seen.retry.stderr).toMatchSnapshot();
      });
    });

    when('[t2] the crew runs the fix the refusal names', () => {
      const seen = useThen('the refusal hook runs', async () =>
        invokeBuiltHook({
          repo: repo.dir,
          hookName: 'pretooluse.forbid-raw-pnpm-install.sh',
          command: 'rhx git.package.install --mode apply',
        }),
      );

      then('it passes, and says naught', () => {
        expect(seen.code).toBe(0);
        expect(seen.stdout).toBe('');
        expect(seen.stderr).toBe('');
      });
    });
  });
});
