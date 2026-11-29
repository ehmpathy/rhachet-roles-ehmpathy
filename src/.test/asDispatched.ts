/**
 * .what = one hook run, as a suite captures it
 */
export interface HookRun {
  code: number;
  stdout: string;
  stderr: string;
}

/**
 * .what = the verdict hooks.dispatch gives for separate rules of one event
 * .why  = the parity oracle of every merged hook (check-permissions, forbid-on-write): the prior
 *         set's runs, merged by the dispatcher's documented rule (rhachet bin/hooks.dispatch.sh
 *         header), written apart from the hooks' own merge (_absorbed.chain.lib.sh)
 * .note = a block wins (every blocker's stderr, in order, then any crash's); else a json
 *         decision is the whole stdout; else a crash (its stderr, its code); else every stdout
 */
export const asDispatched = (runs: HookRun[]): HookRun => {
  const blockers = runs.filter((run) => run.code === 2);
  const crashed = runs.filter((run) => run.code !== 0 && run.code !== 2);
  if (blockers.length)
    return {
      code: 2,
      stdout: '',
      stderr: [...blockers, ...crashed].map((run) => run.stderr).join(''),
    };
  const json = runs.find((run) => run.stdout.startsWith('{'));
  if (json) return { code: 0, stdout: json.stdout, stderr: '' };
  if (crashed.length)
    return {
      code: crashed[0]!.code,
      stdout: '',
      stderr: crashed.map((run) => run.stderr).join(''),
    };
  return {
    code: 0,
    stdout: runs.map((run) => run.stdout).join(''),
    stderr: '',
  };
};
