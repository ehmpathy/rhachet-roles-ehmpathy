import { given, then, useBeforeAll, useThen, when } from 'test-fns';

import { genTestDir, invokeHook } from './.test/invokeHook';

/**
 * .what = acceptance journeys for the EnterWorktree and AskUserQuestion denies
 * .why  = an unattended seat has no human to answer a question or follow a worktree; the
 *         integration suite runs the hook from src/, this one runs the BUILT hook from the
 *         linked role, the path claude code invokes
 */
const HOOK = 'pretooluse.forbid-worktree-askuser.sh';

describe('pretooluse.forbid-worktree-askuser (acceptance)', () => {
  const repo = useBeforeAll(async () => ({
    dir: await genTestDir({ slug: 'forbid-worktree-askuser' }),
  }));

  given('[case1] the bot calls EnterWorktree', () => {
    when('[t0] the linked hook reads the call', () => {
      const res = useThen('the hook runs', async () =>
        invokeHook({
          hookName: HOOK,
          cwd: repo.dir,
          stdin: JSON.stringify({
            tool_name: 'EnterWorktree',
            tool_input: { name: 'wave-report' },
          }),
        }),
      );

      then('it blocks, exit 2, on both streams, and names the paved clone', () => {
        expect(res.code).toBe(2);
        expect(res.stdout).toEqual(res.stderr);
        expect(res.stderr).toContain(
          '✋ ConstraintError: EnterWorktree is forbidden to the mechanic',
        );
        expect(res.stderr).toContain('rhx clone --help');
        expect(res.stderr).toContain(
          "a director makes a crew's tree before the crew boots",
        );
      });

      then('the render matches snapshot', () => {
        expect(res.stderr).toMatchSnapshot();
      });
    });
  });

  given('[case2] the bot calls AskUserQuestion', () => {
    when('[t0] the linked hook reads the call', () => {
      const res = useThen('the hook runs', async () =>
        invokeHook({
          hookName: HOOK,
          cwd: repo.dir,
          stdin: JSON.stringify({
            tool_name: 'AskUserQuestion',
            tool_input: { questions: [{ question: 'which spot?' }] },
          }),
        }),
      );

      then('it blocks, exit 2, on both streams, and names the best guess as the fix', () => {
        expect(res.code).toBe(2);
        expect(res.stdout).toEqual(res.stderr);
        expect(res.stderr).toContain(
          '✋ ConstraintError: AskUserQuestion is forbidden to the mechanic',
        );
        // the cure is never another ask: a plain-text ask parks the seat as the modal does
        expect(res.stderr).toContain(
          'best-guess it, itemize the guess as a fulcrum, and drive on',
        );
        expect(res.stderr).not.toContain('ask in plain chat text');
      });

      then('the render matches snapshot', () => {
        expect(res.stderr).toMatchSnapshot();
      });
    });
  });
});
