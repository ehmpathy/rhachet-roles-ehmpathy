import { spawnSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import { genTempDir, given, then, useThen, when } from 'test-fns';

import {
  asSkillExitStatus,
  SKILL_SPAWN_TIMEOUT_MS,
} from './.test/infra/asSkillExitStatus';
import {
  REVIEWS_APPROVED_BY_HUMAN,
  type ReviewFixture,
} from './.test/infra/mockGh';

/**
 * .what = the pure decisions behind the release grant from an approval
 * .why = each predicate and transformer decides one fork of the grant; a
 *        caselist pins every fork apart from the full skill run (p10)
 */

const SKILL_DIR = path.join(
  __dirname,
  '../../../../../dist/domain.roles/mechanic/skills/git.release',
);

/**
 * .what = source the operations, call one function, return its exit and stdout
 * .why = the functions are bash; a harness is the only way to call one alone
 */
const callOperation = (input: {
  call: string;
  cwd?: string;
}): { stdout: string; status: number } => {
  const harness = `
set -euo pipefail
SKILL_DIR="${SKILL_DIR}"
source "$SKILL_DIR/output.sh"
source "$SKILL_DIR/git.release.operations.sh"
${input.call}
`;
  const result = spawnSync('bash', ['-c', harness], {
    cwd: input.cwd,
    encoding: 'utf-8', // node api requires this exact string
    timeout: SKILL_SPAWN_TIMEOUT_MS,
  });
  return {
    stdout: (result.stdout || '').trim(),
    status: asSkillExitStatus({ result, timeoutMs: SKILL_SPAWN_TIMEOUT_MS }),
  };
};

/** quote a json value for a bash single-quoted argument */
const asBashQuoted = (value: string): string =>
  `'${value.replace(/'/g, `'"'"'`)}'`;

const APPROVAL_READ_CASES: {
  description: string;
  args: string;
  expectDue: boolean;
}[] = [
  {
    description: 'an apply from a feature branch reads the approval',
    args: 'mode=apply from=feat watch=false retry=false',
    expectDue: true,
  },
  {
    description: 'an apply --from main reads none (F3)',
    args: 'mode=apply from=main watch=false retry=false',
    expectDue: false,
  },
  {
    description: 'a plan --from main reads none (F3), as its apply reads none',
    args: 'mode=plan from=main watch=false retry=false',
    expectDue: false,
  },
  {
    description: 'a bare plan reads it, for the preview',
    args: 'mode=plan from=feat watch=false retry=false',
    expectDue: true,
  },
  {
    description: 'a plan --watch reads none: it reads no meter',
    args: 'mode=plan from=feat watch=true retry=false',
    expectDue: false,
  },
  {
    description: 'a plan --retry reads none: it reads no meter',
    args: 'mode=plan from=feat watch=false retry=true',
    expectDue: false,
  },
];

const APPROVER_CASES: {
  description: string;
  reviews: ReviewFixture[];
  expectLogin: string;
}[] = [
  {
    description: 'one human approval names its login',
    reviews: REVIEWS_APPROVED_BY_HUMAN,
    expectLogin: 'reef-keeper',
  },
  {
    description: 'an approval on an older commit still names its login',
    reviews: [
      {
        ...REVIEWS_APPROVED_BY_HUMAN[0]!,
        commit_id: 'a1b2c3da1b2c3da1b2c3da1b2c3da1b2c3da1b2c',
      },
    ],
    expectLogin: 'reef-keeper',
  },
  {
    description: 'of two approvals, the latest names the grant',
    reviews: [
      ...REVIEWS_APPROVED_BY_HUMAN,
      {
        ...REVIEWS_APPROVED_BY_HUMAN[0]!,
        login: 'tide-warden',
        submitted_at: '[time:2]',
      },
    ],
    expectLogin: 'tide-warden',
  },
  {
    description: 'a bot approval beside a human one never names the grant',
    reviews: [
      ...REVIEWS_APPROVED_BY_HUMAN,
      {
        ...REVIEWS_APPROVED_BY_HUMAN[0]!,
        login: 'reef-review[bot]',
        type: 'Bot',
        submitted_at: '[time:2]',
      },
    ],
    expectLogin: 'reef-keeper',
  },
];

describe('git.release.operations: release grant from an approval', () => {
  given('[case1] is_approval_read_due', () => {
    APPROVAL_READ_CASES.forEach((thisCase, index) => {
      when(`[t${index}] ${thisCase.description}`, () => {
        then(thisCase.expectDue ? 'exit 0: due' : 'exit 1: not due', () => {
          const res = callOperation({
            call: `is_approval_read_due ${thisCase.args}`,
          });
          expect(res.status).toEqual(thisCase.expectDue ? 0 : 1);
        });
      });
    });
  });

  given('[case3] get_review_gate_approver', () => {
    APPROVER_CASES.forEach((thisCase, index) => {
      when(`[t${index}] ${thisCase.description}`, () => {
        then(`it names @${thisCase.expectLogin}`, () => {
          const reviewsJson = JSON.stringify(thisCase.reviews);
          const res = callOperation({
            call: `get_review_gate_approver reviews_json=${asBashQuoted(reviewsJson)}`,
          });
          expect(res.status).toEqual(0);
          expect(res.stdout).toEqual(thisCase.expectLogin);
        });
      });
    });
  });

  given('[case6b] a gh that prints a hint on stderr beside its json', () => {
    // a gh build prints a `hint:` line on stderr even when it succeeds; glued
    // into the json, every parse reads empty, and zero checks read as passed
    const GH_WITH_HINT = `gh() { echo 'hint: to wait on this pull request, use gh event listen' >&2; echo '{"title":"feat(reef): add coral","state":"OPEN","statusCheckRollup":[{"status":"IN_PROGRESS","conclusion":""}]}'; }`;

    when('[t0] get_pr_status reads the pr', () => {
      then(
        'the json is gh stdout alone, so the title and the checks parse',
        () => {
          const res = callOperation({
            call: `${GH_WITH_HINT}
get_pr_status 42 | jq -r '.title'`,
          });
          expect(res.status).toEqual(0);
          expect(res.stdout).toEqual('feat(reef): add coral');
        },
      );

      then('a check in progress counts as in progress, never as passed', () => {
        const res = callOperation({
          call: `${GH_WITH_HINT}
counts=$(parse_check_counts "$(get_pr_status 42)")
echo "$counts"`,
        });
        expect(res.stdout).toEqual('passed:0 failed:0 progress:1');
      });
    });

    when('[t1] the gh call fails with its cause on stderr', () => {
      then('the exit code reaches the caller, and stdout stays empty', () => {
        const res = callOperation({
          call: `gh() { echo 'HTTP 401: Bad credentials' >&2; return 4; }
out=$(_gh_with_retry gh pr view 42) || echo "exit=$? out=[$out]"`,
        });
        expect(res.stdout).toEqual('exit=4 out=[]');
      });
    });
  });

  given('[case6] as_one_line_cause', () => {
    when('[t0] the cause carries the tree frame of the pr lookup', () => {
      then('only gh first line stays: one cause, never a run-on', () => {
        const res = callOperation({
          call: `as_one_line_cause text=${asBashQuoted(
            "HTTP 502\nerror: could not query github for open prs on 'x'\n   └─ this is NOT the same as 'no pr found'\n",
          )}`,
        });
        expect(res.status).toEqual(0);
        expect(res.stdout).toEqual('HTTP 502');
      });
    });

    when(
      '[t2] the first line opens with a tree glyph and blank lines lead',
      () => {
        then('the glyph and the blank lines are cut', () => {
          const res = callOperation({
            call: `as_one_line_cause text=${asBashQuoted('\n\n   └─ HTTP 403: Forbidden  \nmore')}`,
          });
          expect(res.stdout).toEqual('HTTP 403: Forbidden');
        });
      },
    );

    when('[t1] the cause is one plain line', () => {
      then('it comes back as it went in', () => {
        const res = callOperation({
          call: `as_one_line_cause text=${asBashQuoted('HTTP 502: Bad Gateway')}`,
        });
        expect(res.stdout).toEqual('HTTP 502: Bad Gateway');
      });
    });
  });

  given('[case5] enable_automerge pins the merge to an approved head', () => {
    /**
     * .what = run enable_automerge with a stub gh that logs its arguments
     * .why  = the pin is an argument of the real gh call; the log is its only trace
     * .mock = gh, logged by arg shape
     * .real = git.release.operations.reviews.external.integration.test.ts (the real gh, no credential)
     */
    const runWithGhLog = (input: { call: string }): { ghCalls: string[] } => {
      const tempDir = genTempDir({ slug: 'automerge-pin', git: true });
      const binDir = path.join(tempDir, 'bin');
      const logFile = path.join(tempDir, 'gh.calls.log');
      fs.mkdirSync(binDir, { recursive: true });
      fs.writeFileSync(
        path.join(binDir, 'gh'),
        `#!/usr/bin/env bash\necho "$*" >> "${logFile}"\n`,
        { mode: 0o755 },
      );
      callOperation({
        call: `PATH="${binDir}:$PATH"; ${input.call}`,
        cwd: tempDir,
      });
      return {
        ghCalls: fs.readFileSync(logFile, 'utf-8').trim().split('\n'),
      };
    };

    when('[t0] an approved head is passed', () => {
      const result = useThen('the arm runs', () =>
        runWithGhLog({ call: 'enable_automerge 42 abc1234' }),
      );

      then('gh merges only that head', () => {
        expect(result.ghCalls).toEqual([
          'pr merge 42 --auto --squash --match-head-commit abc1234',
        ]);
      });
    });

    when('[t1] no head is passed, a stamp grant', () => {
      const result = useThen('the arm runs', () =>
        runWithGhLog({ call: 'enable_automerge 42' }),
      );

      then('gh merges as it did before, with no pin', () => {
        expect(result.ghCalls).toEqual(['pr merge 42 --auto --squash']);
      });
    });
  });

  given('[case4] refund_release_use after a failed arm', () => {
    when(
      '[t0] the grant was an approval, and a stamp of one use sits on disk',
      () => {
        const result = useThen('the refund runs', () => {
          const tempDir = genTempDir({ slug: 'refund-approval', git: true });
          const stampFile = path.join(
            tempDir,
            '.meter',
            'git.release.uses.jsonc',
          );
          fs.mkdirSync(path.dirname(stampFile), { recursive: true });
          fs.writeFileSync(stampFile, JSON.stringify({ uses: 1 }));
          const res = callOperation({
            call: 'RELEASE_USES_LEFT=approval; refund_release_use; echo "spent=$RELEASE_USE_SPENT"',
            cwd: tempDir,
          });
          return {
            ...res,
            stampAfter: JSON.parse(fs.readFileSync(stampFile, 'utf-8')),
          };
        });

        then(
          'it refunds naught: the stamp is untouched, no use is minted',
          () => {
            expect(result.status).toEqual(0);
            expect(result.stdout).toContain('spent=false');
            expect(result.stampAfter).toEqual({ uses: 1 });
          },
        );

        then('it says no stamp was removed since the spend', () => {
          expect(result.stdout).not.toContain('removed since the spend');
        });
      },
    );

    when('[t1] the grant was an approval, and no stamp is on disk', () => {
      const result = useThen('the refund runs', () => {
        const tempDir = genTempDir({
          slug: 'refund-approval-no-stamp',
          git: true,
        });
        return callOperation({
          call: 'RELEASE_USES_LEFT=approval; refund_release_use; echo "spent=$RELEASE_USE_SPENT"',
          cwd: tempDir,
        });
      });

      then('it prints no refund line: there was no spend to return', () => {
        expect(result.status).toEqual(0);
        expect(result.stdout).toContain('spent=false');
        expect(result.stdout).not.toContain('not refunded');
      });
    });
  });
});
