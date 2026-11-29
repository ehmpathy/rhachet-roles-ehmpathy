import { given, then, useBeforeAll, useThen, when } from 'test-fns';

import { genTestDir, invokeHook } from './.test/invokeHook';

/**
 * .what = acceptance journey for the subagent deny of the PermissionRequest decider
 * .why  = a subagent has no human to ask, so its prompt would land on a human who never
 *         spawned it. this runs the BUILT decider from the linked role, the path a seat that
 *         runs `init.claude.permissionrequest.sh` invokes, and parses its decision as json
 * .note = the role registers no PermissionRequest hook; only a seat that seats the decider
 *         (this repo's init) gets the deny. a consumer repo waits on rhachet's `onPermission`
 */
const HOOK = 'permissionrequest.decide-permissions.sh';

describe('permissionrequest.decide-permissions subagent deny (acceptance)', () => {
  const repo = useBeforeAll(async () => ({
    dir: await genTestDir({ slug: 'decide-permissions-subagent' }),
  }));

  given('[case1] a subagent asks for an unpaved Bash call', () => {
    when('[t0] the linked decider reads the request', () => {
      const res = useThen('the decider runs', async () =>
        invokeHook({
          hookName: HOOK,
          cwd: repo.dir,
          env: { CLAUDE_CONFIG_DIR: undefined, HOME: '/nonexistent-home' },
          stdin: JSON.stringify({
            tool_name: 'Bash',
            hook_event_name: 'PermissionRequest',
            agent_id: 'agent-7f3e',
            tool_input: { command: 'du -sh src' },
          }),
        }),
      );

      then('it denies with interrupt false, as valid json, and names the paved path', () => {
        expect(res.code).toBe(0);
        const decision = JSON.parse(res.stdout).hookSpecificOutput.decision;
        expect(decision.behavior).toBe('deny');
        expect(decision.interrupt).toBe(false);
        expect(decision.message).toContain('a subagent has no human to ask');
        expect(decision.message).toContain("run 'rhx list' to see them");
      });

      then('the decision matches snapshot', () => {
        expect(JSON.parse(res.stdout)).toMatchSnapshot();
      });
    });
  });

  given('[case2] a subagent asks to edit a file', () => {
    when('[t0] the linked decider reads the request', () => {
      const res = useThen('the decider runs', async () =>
        invokeHook({
          hookName: HOOK,
          cwd: repo.dir,
          env: { CLAUDE_CONFIG_DIR: undefined, HOME: '/nonexistent-home' },
          stdin: JSON.stringify({
            tool_name: 'Edit',
            hook_event_name: 'PermissionRequest',
            agent_id: 'agent-7f3e',
            tool_input: { file_path: '/home/surfer/reef.md' },
          }),
        }),
      );

      then('it denies, and names why no file tool on that path can pass', () => {
        expect(res.code).toBe(0);
        const decision = JSON.parse(res.stdout).hookSpecificOutput.decision;
        expect(decision.behavior).toBe('deny');
        expect(decision.message).toContain(
          'a file tool reaches only the paths this seat pre-approves',
        );
      });

      then('the decision matches snapshot', () => {
        expect(JSON.parse(res.stdout)).toMatchSnapshot();
      });
    });
  });
});
