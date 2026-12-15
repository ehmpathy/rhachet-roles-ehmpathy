import { spawnSync } from 'child_process';

/**
 * .what = run one husky hook under bash in a repo, and read its verdict
 * .why  = every hook suite asserts the same three facts: exit code, stdout, stderr
 */
export const getOneHookRun = (input: {
  hookPath: string;
  cwd: string;
}): { stdout: string; stderr: string; exitCode: number } => {
  const result = spawnSync('bash', [input.hookPath], {
    cwd: input.cwd,
    encoding: 'utf-8',
    stdio: ['pipe', 'pipe', 'pipe'],
  });
  return {
    stdout: result.stdout ?? '',
    stderr: result.stderr ?? '',
    exitCode: result.status ?? 1,
  };
};
