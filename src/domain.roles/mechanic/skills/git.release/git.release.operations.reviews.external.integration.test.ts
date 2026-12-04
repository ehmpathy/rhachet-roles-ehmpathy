import { spawnSync } from 'child_process';
import * as fs from 'fs';
import { ConstraintError, MalfunctionError } from 'helpful-errors';
import * as path from 'path';
import { genTempDir, given, then, useThen, when } from 'test-fns';

/**
 * .what = the release grant's reviews and head reads, against the REAL gh cli
 * .why  = every other suite fakes gh, each with a `.mock`/`.why`/`.real` block;
 *         this suite is where `.real` points for the two reads this skill adds:
 *         `gh api .../pulls/N/reviews` and `gh api .../pulls/N`, and for the
 *         merge pin of an approved head, `gh pr merge --match-head-commit`
 *         (rule.require.external-contract-integration-tests)
 *
 * .note = no credential is needed, on purpose, so the suite runs on every host
 *         and in ci. it proves the lack-of-creds boundary the rule requires at
 *         minimum: the real gh refuses, and both reads fail loud with a
 *         non-zero exit, which the skill turns into a malfunction on apply
 */
describe('git.release reads — the real gh cli, with no credential at all', () => {
  const skillDir = path.join(__dirname, '.');

  const runRealRead = (input: {
    call: string;
  }): {
    stdout: string;
    stderr: string;
    status: number;
  } => {
    // .why = an empty GH_CONFIG_DIR and no token is the condition of a host
    //        with no `gh auth login`
    const ghConfigDir = genTempDir({ slug: 'gh-no-credential', git: false });
    const env: NodeJS.ProcessEnv = {
      ...process.env,
      GH_CONFIG_DIR: ghConfigDir,
    };
    delete env.GH_TOKEN;
    delete env.GITHUB_TOKEN;
    const harness = `
SKILL_DIR="${skillDir}"
source "$SKILL_DIR/output.sh"
source "$SKILL_DIR/git.release.operations.sh"
${input.call}
`;
    const probe = spawnSync('bash', ['-c', 'command -v gh'], {
      encoding: 'utf-8', // node api requires this exact string
    });
    // a host with no gh fails every read by `command not found`, which proves naught about the credential boundary
    if (probe.status !== 0) {
      fs.rmSync(ghConfigDir, { recursive: true, force: true });
      throw new ConstraintError('the real gh cli is required for this test', {
        hint: 'install gh on this host (https://cli.github.com), then rerun the test',
      });
    }
    const result = spawnSync('bash', ['-c', harness], {
      cwd: path.join(__dirname, '../../../../..'),
      env,
      encoding: 'utf-8', // node api requires this exact string
      timeout: 60_000,
    });
    fs.rmSync(ghConfigDir, { recursive: true, force: true });
    if (result.error)
      throw new ConstraintError('bash is required for this test', {
        error: result.error.message,
        hint: 'install bash on this host, and put it on PATH',
      });
    if (result.status === null)
      throw new MalfunctionError('the real gh read did not exit in 60s', {
        signal: result.signal,
        hint: 'check the network of this host, then rerun the test',
      });
    return {
      stdout: result.stdout ?? '',
      stderr: result.stderr ?? '',
      status: result.status,
    };
  };

  given('[case1] the reviews read of a real public pr', () => {
    when('[t0] get_pr_reviews runs with no credential', () => {
      const result = useThen('the real gh answers', () =>
        runRealRead({ call: 'get_pr_reviews pr_number=1' }),
      );

      then('the read fails loud: non-zero exit, no review payload', () => {
        expect(result.status).not.toEqual(0);
        expect(result.stdout).not.toContain('"state"');
      });
    });
  });

  given('[case2] the head read of a real public pr', () => {
    when('[t0] get_pr_head_sha runs with no credential', () => {
      const result = useThen('the real gh answers', () =>
        runRealRead({ call: 'get_pr_head_sha pr_number=1' }),
      );

      then('the read fails loud: non-zero exit, no sha', () => {
        expect(result.status).not.toEqual(0);
        expect(result.stdout.trim()).toEqual('');
      });
    });
  });

  given('[case3] the merge pin of an approved head', () => {
    when('[t0] the real gh is asked what `pr merge` accepts', () => {
      const result = useThen('the real gh answers', () =>
        runRealRead({ call: 'gh pr merge --help' }),
      );

      then('the pin flag is part of the real contract', () => {
        expect(result.status).toEqual(0);
        expect(result.stdout).toContain('--match-head-commit');
      });
    });

    when('[t1] enable_automerge arms a pinned merge with no credential', () => {
      const result = useThen('the real gh answers', () =>
        runRealRead({
          call: 'enable_automerge 1 abc1234; echo "arm-exit=$?"',
        }),
      );

      then(
        'the arm fails loud: the real gh refuses, and no arm reads as done',
        () => {
          // .note = the real gh exits non-zero (4: auth required); the exact code is gh's, so only the non-zero is pinned
          expect(result.stdout).toMatch(/arm-exit=[1-9]/);
          expect(result.stdout).not.toContain('arm-exit=0');
        },
      );
    });
  });
});
