import * as fs from 'fs';
import { MalfunctionError } from 'helpful-errors';

/**
 * .what = the concerns a review wrote to its output file
 * .why  = an absent file is a review that never wrote its concerns, never a review that found none
 */
export const getReviewConcerns = (input: { outputFile: string }): string => {
  if (!fs.existsSync(input.outputFile))
    throw new MalfunctionError('review wrote no output file', {
      outputFile: input.outputFile,
      hint: 'the review skill failed before it wrote its concerns; read its stderr',
    });
  return fs.readFileSync(input.outputFile, 'utf-8');
};
