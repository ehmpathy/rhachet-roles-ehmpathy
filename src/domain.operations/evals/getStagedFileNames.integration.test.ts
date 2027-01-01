import { spawnSync } from 'child_process';
import * as fs from 'fs';
import { MalfunctionError } from 'helpful-errors';
import * as path from 'path';
import { genTempDir, getError, given, then, when } from 'test-fns';

import { getStagedFileNames } from './getStagedFileNames';

describe('getStagedFileNames', () => {
  given('[case1] a git repo with one staged file', () => {
    when('[t0] the index is read', () => {
      then('it returns the staged path only', () => {
        const repoRoot = genTempDir({ slug: 'getStagedFileNames', git: true });
        fs.writeFileSync(path.join(repoRoot, 'staged.txt'), 'a');
        fs.writeFileSync(path.join(repoRoot, 'loose.txt'), 'b');
        // stage one file; the other stays untracked
        spawnSync('git', ['add', 'staged.txt'], { cwd: repoRoot });
        expect(getStagedFileNames({ repoRoot })).toEqual(['staged.txt']);
      });
    });
  });

  given('[case2] a git repo with a clean index', () => {
    when('[t0] the index is read', () => {
      then('it returns an empty list', () => {
        const repoRoot = genTempDir({ slug: 'getStagedFileNames', git: true });
        expect(getStagedFileNames({ repoRoot })).toEqual([]);
      });
    });
  });

  given('[case3] a dir that is no git work tree', () => {
    when('[t0] the index is read', () => {
      then('it fails loud, so a failed git never reads as clean', () => {
        const repoRoot = genTempDir({ slug: 'getStagedFileNames', git: false });
        const error = getError(() => getStagedFileNames({ repoRoot }));
        expect(error).toBeInstanceOf(MalfunctionError);
      });
    });
  });
});
