import { spawnSync } from 'child_process';
import { MalfunctionError } from 'helpful-errors';

/**
 * .what = the paths in the staged index of a repo
 * .why  = a staged file would join the eval review targets, so the eval refuses one
 */
export const getStagedFileNames = (input: { repoRoot: string }): string[] => {
  const result = spawnSync('git', ['diff', '--cached', '--name-only'], {
    cwd: input.repoRoot,
  });

  // a git that cannot run is no proof of a clean index
  if (result.error || result.status !== 0)
    throw new MalfunctionError('git diff --cached failed', {
      repoRoot: input.repoRoot,
      error: result.error?.message ?? null,
      stderr: result.stderr?.toString() ?? null,
    });

  return result.stdout
    .toString()
    .split('\n')
    .filter((line) => line.trim().length > 0);
};
