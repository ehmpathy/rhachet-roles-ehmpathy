import { spawnSync } from 'child_process';
import * as fs from 'fs';
import { ConstraintError, UnexpectedCodePathError } from 'helpful-errors';
import * as path from 'path';

import { getReviewConcerns } from '@src/domain.operations/evals/getReviewConcerns';
import { getStagedFileNames } from '@src/domain.operations/evals/getStagedFileNames';
import { parseReviewCounts } from '@src/domain.roles/.evals/review/parseReviewCounts';
import type { ReviewResult } from '@src/domain.roles/.evals/schemas';

/**
 * .what = run a rubric review against code content
 * .why  = executes the rubric skill and captures output
 */
export const runRubricReview = async (input: {
  /** rubric slug to run */
  rubric: string;
  /** role that owns this rubric */
  role: string;
  /** code content to review */
  code: string;
  /** base path to domain.roles */
  domainRolesDir: string;
  /** brain slug for comparison evals (default: uses rubric default) */
  brain?: string;
}): Promise<ReviewResult> => {
  // write code to temp file within repo
  // .note = bhrain review resolves --paths via globby, which respects
  //         .gitignore. the fixture must live OUTSIDE gitignored dirs
  //         (not under .cache/ or dist/) or the review sees zero files.
  //         cleanup in the finally block keeps the fixture out of commits.
  // domainRolesDir = repo/src/domain.roles, so go up two levels
  const repoRoot = path.join(input.domainRolesDir, '..', '..');
  const scratchDir = path.join(repoRoot, 'review-eval.scratch');
  if (!fs.existsSync(scratchDir)) fs.mkdirSync(scratchDir, { recursive: true });
  const tempDir = fs.mkdtempSync(path.join(scratchDir, 'run-'));
  const tempFile = path.join(tempDir, 'code.ts');
  fs.writeFileSync(tempFile, input.code);

  // compute relative path for bhrain skill
  const tempFileRelative = path.relative(repoRoot, tempFile);

  // .note = bhrain 0.46.0 prints only the tally to stdout and writes the
  //         concerns to --output. the evaluator judges the concerns, so the
  //         run reads that file back into stdout.
  const outputFile = path.join(tempDir, 'review.md');
  const outputFileRelative = path.relative(repoRoot, outputFile);

  const skillPath = path.join(
    input.domainRolesDir,
    input.role,
    'skills/review',
    `review.rubric=${input.rubric}.sh`,
  );

  const startTime = Date.now();

  try {
    // refuse a staged index, since staged files would join the review targets
    const stagedFileNames = getStagedFileNames({ repoRoot });
    if (stagedFileNames.length > 0)
      throw new ConstraintError('staged files would join the eval targets', {
        staged: stagedFileNames,
        fix: 'unstage them (git restore --staged), then run the eval again',
      });

    // build args for rubric skill
    // .note = the fixture is untracked, so bhrain drops it from the default
    //         since-main diff joined by intersect. the since-staged diff lists
    //         only staged files, and the guard above proves there are none,
    //         so a union with it leaves the fixture as the one target.
    const skillArgs = [
      '--paths-with',
      tempFileRelative,
      '--focus',
      'push',
      '--diffs',
      'since-staged',
      '--join',
      'union',
      '--output',
      outputFileRelative,
    ];
    if (input.brain) {
      skillArgs.push('--brain', input.brain);
    }

    // run the rubric skill
    // note: encoding is a Node.js spawnSync api requirement
    // note: env inherits keyrack credentials from parent process
    const result = spawnSync('bash', [skillPath, ...skillArgs], {
      cwd: repoRoot,
      encoding: 'utf-8',
      stdio: ['pipe', 'pipe', 'pipe'],
      timeout: 180000, // 3 minute timeout per review call
      env: process.env,
    });

    const durationMs = Date.now() - startTime;

    // handle timeout or signal termination
    if (result.error) {
      throw new UnexpectedCodePathError('rubric review spawn failed', {
        rubric: input.rubric,
        skillPath,
        error: result.error.message,
        durationMs,
      });
    }

    // join the tally with the concerns the review wrote to its output file
    const stdoutTally = result.stdout ?? '';
    const concerns = getReviewConcerns({ outputFile });
    const stdout = `${stdoutTally}\n${concerns}`;
    const stderr = result.stderr ?? '';
    const counts = parseReviewCounts({
      stdout: stdoutTally,
      stderr,
      rubric: input.rubric,
    });

    return {
      rubric: input.rubric,
      exitCode: result.status ?? 1,
      blockerCount: counts.blockerCount,
      nitpickCount: counts.nitpickCount,
      stdout,
      stderr,
      durationMs,
    };
  } finally {
    // cleanup temp files regardless of success or failure
    // .note = the scratch parent stays: an empty dir is untracked by git, and
    //         a teardown of it would race a concurrent run
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
};
