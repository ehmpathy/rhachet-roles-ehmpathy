import * as fs from 'fs';
import { MalfunctionError } from 'helpful-errors';
import * as path from 'path';
import { given, then, when } from 'test-fns';

import { ROLE_MECHANIC } from '../../getMechanicRole';

/**
 * .what = each merged hook's chain deadline sits inside its registered window, with room to spare
 * .why  = the deadline is a shell constant and the window lives in the role registry; no other
 *         code ties them. a window cut below its deadline lets the harness kill the chain, and
 *         claude code reads a killed PreToolUse hook as a permit: every merged gate goes inert
 */
const HOOKS_DIR = __dirname;

// the seconds the chain needs past its last check to merge, render, and exit
const MERGE_MARGIN_SECONDS = 3;

const MERGED_HOOKS = [
  'pretooluse.check-permissions',
  'pretooluse.forbid-on-write',
];

/**
 * .what = the seconds of a registry window, in either iso duration form ('PT30S' or { seconds: 30 })
 */
const asSecondsOfIsoDuration = (input: {
  duration: string | { minutes?: number; seconds?: number };
}): number => {
  if (typeof input.duration !== 'string')
    return (input.duration.minutes ?? 0) * 60 + (input.duration.seconds ?? 0);
  const found = /^PT(\d+)S$/.exec(input.duration);
  if (!found)
    throw new MalfunctionError('registry window is no whole-second duration', {
      duration: input.duration,
      hint: 'declare the hook timeout as PT<n>S in getMechanicRole.ts',
    });
  return Number(found[1]);
};

/**
 * .what = the chain deadline a merged hook declares, in seconds
 */
const getChainDeadlineOfHook = (input: { hook: string }): number => {
  const body = fs.readFileSync(
    path.join(HOOKS_DIR, `${input.hook}.sh`),
    'utf-8',
  );
  const found = /^\s*ABSORBED_CHAIN_DEADLINE=(\d+)\s*$/m.exec(body);
  if (!found)
    throw new MalfunctionError('merged hook declares no chain deadline', {
      hook: input.hook,
      hint: 'set ABSORBED_CHAIN_DEADLINE=<n> before run_absorbed_chain',
    });
  return Number(found[1]);
};

/**
 * .what = the window the role registers for a hook, in seconds
 */
const getRegisteredWindowOfHook = (input: { hook: string }): number => {
  const registered = (ROLE_MECHANIC.hooks?.onBrain?.onTool ?? []).find(
    (entry) => entry.command.endsWith(`/${input.hook}.sh`),
  );
  if (!registered?.timeout)
    throw new MalfunctionError('merged hook is not registered with a timeout', {
      hook: input.hook,
      hint: 'register the hook in getMechanicRole.ts onTool with a timeout',
    });
  return asSecondsOfIsoDuration({ duration: registered.timeout });
};

describe('_absorbed.chain windows', () => {
  given('[case1] every merged hook of the mechanic role', () => {
    for (const hook of MERGED_HOOKS) {
      when(`[t0] ${hook} is read beside its registry entry`, () => {
        then(
          `its chain deadline plus ${MERGE_MARGIN_SECONDS}s fits inside its registered window`,
          () => {
            const deadline = getChainDeadlineOfHook({ hook });
            const window = getRegisteredWindowOfHook({ hook });
            expect(deadline + MERGE_MARGIN_SECONDS).toBeLessThanOrEqual(window);
          },
        );
      });
    }
  });
});
