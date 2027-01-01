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

import { getReviewConcerns } from './getReviewConcerns';

describe('getReviewConcerns', () => {
  given('[case1] a review output file that the review wrote', () => {
    const scene = useBeforeAll(async () => {
      const dir = genTempDir({ slug: 'getReviewConcerns', git: false });
      const outputFile = path.join(dir, 'review.md');
      fs.writeFileSync(outputFile, '# blocker.1: a part serves no promise');
      return { outputFile };
    });

    when('[t0] the concerns are read', () => {
      then('it returns the file text', () => {
        expect(getReviewConcerns({ outputFile: scene.outputFile })).toEqual(
          '# blocker.1: a part serves no promise',
        );
      });
    });
  });

  given('[case2] a review that wrote no output file', () => {
    const scene = useBeforeAll(async () => ({
      outputFile: path.join(
        genTempDir({ slug: 'getReviewConcerns', git: false }),
        'review.md',
      ),
    }));

    when('[t0] the concerns are read', () => {
      then('it fails loud, so no file never reads as no concerns', async () => {
        const error = await getError(() =>
          getReviewConcerns({ outputFile: scene.outputFile }),
        );
        expect(error).toBeInstanceOf(MalfunctionError);
        expect(error.message).toContain('no output file');
      });
    });
  });
});
