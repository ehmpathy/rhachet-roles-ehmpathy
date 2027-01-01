import { spawnSync } from 'child_process';
import * as fs from 'fs';
import { MalfunctionError } from 'helpful-errors';
import * as path from 'path';
import {
  genTempDir,
  getError,
  given,
  then,
  useBeforeAll,
  when,
} from 'test-fns';

import { getStagedFileNames } from './getStagedFileNames';

describe('getStagedFileNames', () => {
  given('[case1] a git repo with one staged file', () => {
    const scene = useBeforeAll(async () => {
      const repoRoot = genTempDir({ slug: 'getStagedFileNames', git: true });
      fs.writeFileSync(path.join(repoRoot, 'staged.txt'), 'a');
      fs.writeFileSync(path.join(repoRoot, 'loose.txt'), 'b');
      // stage one file; the other stays untracked
      spawnSync('git', ['add', 'staged.txt'], { cwd: repoRoot });
      return { repoRoot };
    });

    when('[t0] the index is read', () => {
      then('it returns the staged path only', () => {
        expect(getStagedFileNames({ repoRoot: scene.repoRoot })).toEqual([
          'staged.txt',
        ]);
      });
    });
  });

  given('[case2] a git repo with a clean index', () => {
    const scene = useBeforeAll(async () => ({
      repoRoot: genTempDir({ slug: 'getStagedFileNames', git: true }),
    }));

    when('[t0] the index is read', () => {
      then('it returns an empty list', () => {
        expect(getStagedFileNames({ repoRoot: scene.repoRoot })).toEqual([]);
      });
    });
  });

  given('[case3] a dir that is no git work tree', () => {
    const scene = useBeforeAll(async () => ({
      repoRoot: genTempDir({ slug: 'getStagedFileNames', git: false }),
    }));

    when('[t0] the index is read', () => {
      then('it fails loud, so a failed git never reads as clean', async () => {
        const error = await getError(() =>
          getStagedFileNames({ repoRoot: scene.repoRoot }),
        );
        expect(error).toBeInstanceOf(MalfunctionError);
      });
    });
  });
});
