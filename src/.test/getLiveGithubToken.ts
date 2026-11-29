import { spawnSync } from 'child_process';
import { ConstraintError } from 'helpful-errors';
import * as path from 'path';

// the repo root, two dirs above this file, so the read works wherever jest runs
const REPO_ROOT = path.join(__dirname, '..', '..');

/**
 * .what = the ehmpath test token for a live github read: from the env, else from the unlocked keyrack
 * .why  = an unlock grants the key to the keyrack daemon, not to the jest env,
 *         so the read mirrors the daemon's own `keyrack get --json`
 * .note = call it only inside a `TEST_LIVE=github` case: absent, it throws a ConstraintError
 *         that names the unlock and the foreman's set, never a skip
 */
export const getLiveGithubToken = (): string => {
  const fromEnv = process.env.EHMPATHY_SEATURTLE_GITHUB_TOKEN;
  if (fromEnv) return fromEnv;
  const answer = spawnSync(
    path.join(REPO_ROOT, 'node_modules', '.bin', 'rhachet'),
    [
      'keyrack',
      'get',
      '--key',
      'EHMPATHY_SEATURTLE_GITHUB_TOKEN',
      '--owner',
      'ehmpath',
      '--env',
      'test',
      '--json',
    ],
    { encoding: 'utf-8', cwd: REPO_ROOT }, // note: node's option name
  );
  const fromKeyrack: unknown = (() => {
    try {
      return JSON.parse(answer.stdout ?? '')?.grant?.key?.secret;
    } catch (error) {
      // only a reply that is not json reads as no grant; its stdout rides the error below
      if (!(error instanceof SyntaxError)) throw error;
      return null;
    }
  })();
  if (typeof fromKeyrack === 'string' && fromKeyrack) return fromKeyrack;
  throw new ConstraintError(
    'EHMPATHY_SEATURTLE_GITHUB_TOKEN is required for the real github read',
    {
      hint: 'TEST_LIVE=github names this live run, so the token must be at hand. locked: rhx keyrack unlock --owner ehmpath --env test · absent: a human runs rhx keyrack set --owner ehmpath --key EHMPATHY_SEATURTLE_GITHUB_TOKEN --env test --vault <vault>',
      keyrackExit: answer.status,
      keyrackStdout: (answer.stdout ?? '').trim().slice(-200),
      keyrackStderr: (answer.stderr ?? '').trim().slice(-200),
    },
  );
};
