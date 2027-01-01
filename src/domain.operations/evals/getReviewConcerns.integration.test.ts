import * as fs from 'fs';
import { MalfunctionError } from 'helpful-errors';
import * as path from 'path';
import { genTempDir, getError, given, then, when } from 'test-fns';

import { getReviewConcerns } from './getReviewConcerns';

describe('getReviewConcerns', () => {
  given('[case1] a review output file that the review wrote', () => {
    when('[t0] the concerns are read', () => {
      then('it returns the file text', () => {
        const dir = genTempDir({ slug: 'getReviewConcerns', git: false });
        const outputFile = path.join(dir, 'review.md');
        fs.writeFileSync(outputFile, '# blocker.1: a part serves no promise');
        expect(getReviewConcerns({ outputFile })).toEqual(
          '# blocker.1: a part serves no promise',
        );
      });
    });
  });

  given('[case2] a review that wrote no output file', () => {
    when('[t0] the concerns are read', () => {
      then('it fails loud, so no file never reads as no concerns', () => {
        const dir = genTempDir({ slug: 'getReviewConcerns', git: false });
        const error = getError(() =>
          getReviewConcerns({ outputFile: path.join(dir, 'review.md') }),
        );
        expect(error).toBeInstanceOf(MalfunctionError);
        expect(error.message).toContain('no output file');
      });
    });
  });
});
