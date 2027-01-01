import { spawnSync } from 'child_process';
import * as fs from 'fs';
import { ConstraintError } from 'helpful-errors';
import * as path from 'path';
import {
  genTempDir,
  getError,
  given,
  then,
  useBeforeAll,
  when,
} from 'test-fns';

import { runRubricReview } from './runRubricReview';

/**
 * .what = the guard of runRubricReview, which acts before any paid brain is reached
 * .why  = the live path of the review is a paid eval (F022), so the guard is the part a suite can run
 */
describe('runRubricReview', () => {
  given('[case1] a repo whose index has a staged file', () => {
    const scene = useBeforeAll(async () => {
      const repoRoot = genTempDir({ slug: 'runRubricReview', git: true });
      fs.writeFileSync(path.join(repoRoot, 'staged.txt'), 'a');
      spawnSync('git', ['add', 'staged.txt'], { cwd: repoRoot });
      return { repoRoot };
    });

    when('[t0] a rubric review is run against it', () => {
      then('it refuses, and names the staged file and the fix', async () => {
        const error = await getError(
          runRubricReview({
            rubric: 'arch-hazards-maintenance',
            role: 'architect',
            code: 'export const a = 1;',
            domainRolesDir: path.join(scene.repoRoot, 'src', 'domain.roles'),
          }),
        );
        expect(error).toBeInstanceOf(ConstraintError);
        expect(error.message).toContain(
          'staged files would join the eval targets',
        );
        expect(error.message).toContain('staged.txt');
        expect(error.message).toContain('ask your sponsor to unstage them');
        expect(error.message).toMatchSnapshot();
      });
    });

    when('[t1] the refusal is done', () => {
      then('the scratch fixture of the run is removed', () => {
        const scratchDir = path.join(scene.repoRoot, 'review-eval.scratch');
        const runDirs = fs.existsSync(scratchDir)
          ? fs.readdirSync(scratchDir)
          : [];
        expect(runDirs).toEqual([]);
      });
    });
  });
});
