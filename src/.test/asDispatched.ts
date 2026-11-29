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

/**
 * .what = the verdict a merged hook owes for the prior set: the dispatcher's, with each
 *         byte-identical refusal said once
 * .why  = one host fault (an absent jq, a payload no check can parse) that every absorbed check
 *         names alike reads as one failure, not one per check (_absorbed.chain.lib.sh)
 */
export const asMergedVerdict = (runs: HookRun[]): HookRun => {
  const verdict = asDispatched(runs);
  if (verdict.code !== 2) return verdict;
  const refusals = [
    ...runs.filter((run) => run.code === 2),
    ...runs.filter((run) => run.code !== 0 && run.code !== 2),
  ].map((run) => run.stderr);
  return {
    ...verdict,
    stderr: [...new Set(refusals.filter(Boolean))].join(''),
  };
};
