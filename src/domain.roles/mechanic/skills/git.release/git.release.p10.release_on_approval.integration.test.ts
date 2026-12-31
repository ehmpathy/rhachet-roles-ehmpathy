import { spawnSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import { genTempDir, given, then, useThen, when } from 'test-fns';

import { configureTestGitUser } from '@src/.test/configureTestGitUser';

import {
  asSkillExitStatus,
  SKILL_SPAWN_TIMEOUT_MS,
} from './.test/infra/asSkillExitStatus';
import {
  MOCK_FEAT_HEAD_SHA,
  REVIEWS_APPROVED_BY_HUMAN,
  type ReviewFixture,
  type Scene,
  setGitReleaseUsesOrgAllowed,
  writeSceneGhMock,
} from './.test/infra/mockGh';
import { setGitBranchPushed } from './.test/infra/setGitBranchPushed';
import { asSnapshotReadyWithAnsi } from './.test/infra/snapshotOps';

/**
 * .what = p10: a human's approval of the pr head is the release grant
 * .why = an approved, green feature pr ships with no release stamp, and
 *        spends none; an unapproved pr keeps the stamp rules; the global
 *        and org levels still refuse (vision cases 1-8)
 */

jest.setTimeout(150000);

// ============================================================================
// test infrastructure
// ============================================================================

const SKILL_DIR = path.join(
  __dirname,
  '../../../../../dist/domain.roles/mechanic/skills/git.release',
);
const SKILL_PATH = path.join(SKILL_DIR, 'git.release.sh');
const USES_PATH = path.join(SKILL_DIR, 'git.release.uses.sh');

/** the local stamp a scene starts with; 'unset' = no stamp file */
type StampLevel = 'unset' | 0 | 1 | 'infinite';

/** an approval review submitted on an older commit, before a later push */
const REVIEWS_APPROVED_ON_OLDER_COMMIT: ReviewFixture[] = [
  {
    ...REVIEWS_APPROVED_BY_HUMAN[0]!,
    commit_id: 'a1b2c3da1b2c3da1b2c3da1b2c3da1b2c3da1b2c',
  },
];

/** an approval by a bot account, no human review */
const REVIEWS_APPROVED_BY_BOT: ReviewFixture[] = [
  {
    login: 'reef-review[bot]',
    type: 'Bot',
    association: 'NONE',
    state: 'APPROVED',
    submitted_at: '[time:1]',
    commit_id: MOCK_FEAT_HEAD_SHA,
  },
];

/** an approval by the seaturtle clone account, which reads `type: User` */
const REVIEWS_APPROVED_BY_ROSTER: ReviewFixture[] = [
  {
    login: 'ehm-seaturtle',
    type: 'User',
    association: 'MEMBER',
    state: 'APPROVED',
    submitted_at: '[time:1]',
    commit_id: MOCK_FEAT_HEAD_SHA,
  },
];

/** an approval by a human with no authority on the repo */
const REVIEWS_APPROVED_BY_CONTRIBUTOR: ReviewFixture[] = [
  {
    login: 'kelp-drifter',
    type: 'User',
    association: 'CONTRIBUTOR',
    state: 'APPROVED',
    submitted_at: '[time:1]',
    commit_id: MOCK_FEAT_HEAD_SHA,
  },
];

/** an approval whose author's account was since deleted: github returns `user: null` */
const REVIEWS_APPROVED_BY_DELETED: ReviewFixture[] = [
  {
    login: null,
    type: null,
    association: 'MEMBER',
    state: 'APPROVED',
    submitted_at: '[time:1]',
    commit_id: MOCK_FEAT_HEAD_SHA,
  },
];

/** one human approved, another asked for changes */
const REVIEWS_APPROVED_AND_CHANGES_REQUESTED: ReviewFixture[] = [
  ...REVIEWS_APPROVED_BY_HUMAN,
  {
    login: 'tide-warden',
    type: 'User',
    association: 'MEMBER',
    state: 'CHANGES_REQUESTED',
    submitted_at: '[time:2]',
    commit_id: MOCK_FEAT_HEAD_SHA,
  },
];

const setupScene = (input: {
  scene: Scene;
  slug: string;
  stamp: StampLevel;
  global?: 'unset' | 'blocked' | 'corrupt';
  org?: 'allowed' | 'unset' | 'blocked' | 'corrupt';
}): {
  tempDir: string;
  fakeBinDir: string;
  stampFile: string;
  cleanup: () => void;
} => {
  const tempDir = genTempDir({ slug: input.slug, git: true });
  const fakeBinDir = path.join(tempDir, '.fakebin');
  fs.mkdirSync(fakeBinDir, { recursive: true });

  const stateDir = path.join(tempDir, '.mock-state');
  fs.mkdirSync(stateDir, { recursive: true });

  /**
   * .mock = gh (a scene of prs and reviews) and rhachet keyrack
   * .why  = a real github pr, a human approver, and a push after review cannot be made at will; ci would need a live repo
   * .real = git.release.operations.reviews.external.integration.test.ts and git.release.p8.creds_absent.real_boundary.integration.test.ts run the real gh
   */
  writeSceneGhMock({ scene: input.scene, mockBinDir: fakeBinDir, stateDir });

  const rhachetMock = `#!/bin/bash
if [[ "$1" == "keyrack" && "$2" == "get" ]]; then
  echo '{"grant":{"key":{"secret":"mock-github-token"}}}'
  exit 0
fi
echo "mock: unhandled rhachet $*" >&2
exit 1
`;
  const nodeModulesBinDir = path.join(tempDir, 'node_modules', '.bin');
  fs.mkdirSync(nodeModulesBinDir, { recursive: true });
  fs.writeFileSync(path.join(nodeModulesBinDir, 'rhachet'), rhachetMock, {
    mode: 0o755,
  });
  fs.writeFileSync(path.join(fakeBinDir, 'rhachet'), rhachetMock, {
    mode: 0o755,
  });

  configureTestGitUser({ cwd: tempDir });
  spawnSync(
    'git',
    ['remote', 'add', 'origin', 'https://github.com/test/repo'],
    {
      cwd: tempDir,
    },
  );
  spawnSync(
    'git',
    ['symbolic-ref', 'refs/remotes/origin/HEAD', 'refs/remotes/origin/main'],
    { cwd: tempDir },
  );
  spawnSync('git', ['tag', 'v1.2.3'], { cwd: tempDir });
  if (input.scene.branch === 'feat')
    spawnSync('git', ['checkout', '-b', 'turtle/feature-x'], { cwd: tempDir });
  if (input.scene.branch === 'main')
    spawnSync('git', ['branch', '-M', 'main'], { cwd: tempDir });

  // org level: allowed unless the scene leaves it unset, blocks it, or damages its file
  const globalMeterDir = path.join(
    tempDir,
    '.rhachet/storage/repo=ehmpathy/role=mechanic/.meter',
  );
  const orgLevel = input.org ?? 'allowed';
  if (orgLevel !== 'unset') setGitReleaseUsesOrgAllowed({ tempDir });
  if (orgLevel === 'blocked')
    fs.writeFileSync(
      path.join(globalMeterDir, 'git.release.uses.org.jsonc'),
      JSON.stringify({ orgs: { ehmpathy: 'blocked' } }),
    );
  if (orgLevel === 'corrupt')
    fs.writeFileSync(
      path.join(globalMeterDir, 'git.release.uses.org.jsonc'),
      '{ this is not json',
    );

  // global level: a host-wide block, or a damaged file
  if (input.global === 'blocked' || input.global === 'corrupt') {
    fs.mkdirSync(globalMeterDir, { recursive: true });
    fs.writeFileSync(
      path.join(globalMeterDir, 'git.release.uses.jsonc'),
      input.global === 'blocked'
        ? JSON.stringify({ blocked: true })
        : '{ this is not json',
    );
  }

  // local level: the stamp
  const stampFile = path.join(tempDir, '.meter', 'git.release.uses.jsonc');
  if (input.stamp !== 'unset') {
    fs.mkdirSync(path.dirname(stampFile), { recursive: true });
    fs.writeFileSync(stampFile, JSON.stringify({ uses: input.stamp }));
  }

  setGitBranchPushed({ tempDir });

  return {
    tempDir,
    fakeBinDir,
    stampFile,
    cleanup: () => fs.rmSync(tempDir, { recursive: true, force: true }),
  };
};

const runExecutable = (input: {
  executable: string;
  args: string[];
  env: { tempDir: string; fakeBinDir: string };
}): { stdout: string; stderr: string; status: number } => {
  const result = spawnSync('bash', [input.executable, ...input.args], {
    cwd: input.env.tempDir,
    env: {
      ...process.env,
      PATH: /* .mock = gh, git, rhachet — contract in .test/infra/mockGh.ts */ `${input.env.fakeBinDir}:${process.env.PATH}`,
      TERM: 'dumb',
      HOME: input.env.tempDir,
      EHMPATHY_SEATURTLE_GITHUB_TOKEN: 'fake-token',
      GIT_RELEASE_TEST_MODE: 'true',
    },
    encoding: 'utf-8',
    timeout: SKILL_SPAWN_TIMEOUT_MS,
  });
  return {
    stdout: result.stdout || '',
    stderr: result.stderr || '',
    status: asSkillExitStatus({ result, timeoutMs: SKILL_SPAWN_TIMEOUT_MS }),
  };
};

/** read the stamp after a run: null when no stamp file exists */
const getStampAfter = (input: { stampFile: string }): unknown =>
  fs.existsSync(input.stampFile)
    ? JSON.parse(fs.readFileSync(input.stampFile, 'utf-8'))
    : null;

/**
 * .what = run one scene to its result, then clean up
 * .why = each then reads one result; the scene is set up and torn down once
 */
const runScene = (input: {
  scene: Scene;
  slug: string;
  stamp: StampLevel;
  global?: 'unset' | 'blocked' | 'corrupt';
  org?: 'allowed' | 'unset' | 'blocked' | 'corrupt';
  executable?: string;
  args: string[];
}): { stdout: string; status: number; stampAfter: unknown } => {
  const env = setupScene(input);
  try {
    const result = runExecutable({
      executable: input.executable ?? SKILL_PATH,
      args: input.args,
      env,
    });
    return {
      stdout: result.stdout,
      status: result.status,
      stampAfter: getStampAfter({ stampFile: env.stampFile }),
    };
  } finally {
    env.cleanup();
  }
};

/**
 * .what = run one scene once, inside the when, and share its result
 * .why = the spawn runs at test time, never at collection: a -t filter skips
 *        it, and a setup fault fails one case, not the whole file
 */
const useScene = (
  input: Parameters<typeof runScene>[0],
): ReturnType<typeof runScene> =>
  useThen('the scene runs', async () => runScene(input));

const SCENE_APPROVED: Scene = {
  branch: 'feat',
  featPr: 'passed:wout-automerge',
  featPrReviews: REVIEWS_APPROVED_BY_HUMAN,
};

// ============================================================================
// apply on a feature pr
// ============================================================================

describe('git.release.p10.release_on_approval', () => {
  given('[case1] an approved, green pr with no release stamp', () => {
    when('[t0] apply into main', () => {
      const res = useScene({
        scene: SCENE_APPROVED,
        slug: 'approval-no-stamp',
        stamp: 'unset',
        args: ['--mode', 'apply'],
      });

      then('it ships, exit 0', () => {
        expect(res.status).toEqual(0);
        expect(res.stdout).toContain('automerge enabled');
      });

      then('the 🥥 names whose approval granted it, one fact per line', () => {
        expect(res.stdout).toContain(
          "├─ @reef-keeper's approval of pr #42 granted this release",
        );
        expect(res.stdout).toContain('├─ the merge is pinned to feedc0d');
        expect(res.stdout).toContain('├─ no release stamp was spent');
      });

      then('the 🥥 says the approval grants the next hop', () => {
        expect(res.stdout).toContain(
          'into prod next? the same approval grants it: rhx git.release --into prod --mode apply',
        );
      });

      then('the output has one 🐚 root', () => {
        expect(res.stdout).not.toContain('🐚 release grant');
        expect(res.stdout).not.toContain('🐚 continue?');
      });

      then('no stamp is written', () => {
        expect(res.stampAfter).toBeNull();
      });

      then('the output matches the snapshot', () => {
        expect(asSnapshotReadyWithAnsi(res.stdout)).toMatchSnapshot();
      });
    });
  });

  given('[case1b] an approved, green pr with a one-use stamp', () => {
    when('[t0] apply into main', () => {
      const res = useScene({
        scene: SCENE_APPROVED,
        slug: 'approval-with-stamp',
        stamp: 1,
        args: ['--mode', 'apply'],
      });

      then('it ships, and the stamp is left whole', () => {
        expect(res.status).toEqual(0);
        expect(res.stdout).toContain('granted this release');
        expect(res.stdout).not.toContain('one release stamp was spent');
        expect(res.stampAfter).toEqual({ uses: 1 });
      });

      then('the output matches the snapshot', () => {
        expect(asSnapshotReadyWithAnsi(res.stdout)).toMatchSnapshot();
      });
    });
  });

  given(
    '[case1d] an approved, green pr with a one-use stamp, released into prod',
    () => {
      when('[t0] apply into prod: the feature pr, then the release pr', () => {
        const res = useScene({
          scene: {
            ...SCENE_APPROVED,
            releasePr: 'passed:wout-automerge',
            tagWorkflows: 'passed',
          },
          slug: 'approval-with-stamp-into-prod',
          stamp: 1,
          args: ['--into', 'prod', '--mode', 'apply'],
        });

        then(
          'both hops ship on the approval, and the stamp is left whole',
          () => {
            expect(res.status).toEqual(0);
            expect(res.stdout).toContain('chore(release)');
            expect(res.stdout).not.toContain('one release stamp was spent');
            expect(res.stampAfter).toEqual({ uses: 1 });
          },
        );

        then('the output matches the snapshot', () => {
          expect(asSnapshotReadyWithAnsi(res.stdout)).toMatchSnapshot();
        });
      });
    },
  );

  given(
    '[case1c] an approved, green pr with no stamp, released into prod',
    () => {
      when('[t0] apply into prod: the feature pr, then the release pr', () => {
        const res = useScene({
          scene: {
            ...SCENE_APPROVED,
            releasePr: 'passed:wout-automerge',
            tagWorkflows: 'passed',
          },
          slug: 'approval-into-prod',
          stamp: 'unset',
          args: ['--into', 'prod', '--mode', 'apply'],
        });

        then('both hops ship on the one approval, exit 0', () => {
          expect(res.status).toEqual(0);
          expect(res.stdout).toContain('chore(release)');
          expect(res.stdout).not.toContain('no release grant on this tree');
        });

        then(
          'the footer names the approval, and no stamp is spent or written',
          () => {
            expect(res.stdout).toContain(
              "@reef-keeper's approval of pr #42 granted this release",
            );
            expect(res.stdout).toContain('the merge is pinned to feedc0d');
            expect(res.stdout).not.toContain('one release stamp was spent');
            expect(res.stampAfter).toBeNull();
          },
        );

        then('the output matches the snapshot', () => {
          expect(asSnapshotReadyWithAnsi(res.stdout)).toMatchSnapshot();
        });
      });
    },
  );

  given(
    '[case1e] a rerun into prod after the approved feature pr merged',
    () => {
      when('[t0] apply into prod with no stamp', () => {
        const res = useScene({
          scene: {
            ...SCENE_APPROVED,
            featPr: 'merged',
            releasePr: 'passed:wout-automerge',
            tagWorkflows: 'passed',
          },
          slug: 'approval-rerun-after-merge',
          stamp: 'unset',
          args: ['--into', 'prod', '--mode', 'apply'],
        });

        then('the approval is read from the merged pr, and it ships', () => {
          expect(res.status).toEqual(0);
          expect(res.stdout).not.toContain('no release grant on this tree');
          expect(res.stampAfter).toBeNull();
        });

        then('the output matches the snapshot', () => {
          expect(asSnapshotReadyWithAnsi(res.stdout)).toMatchSnapshot();
        });
      });
    },
  );

  given('[case2] a pr with no review and no release stamp', () => {
    when('[t0] apply into main', () => {
      const res = useScene({
        scene: { branch: 'feat', featPr: 'passed:wout-automerge' },
        slug: 'no-review-no-stamp',
        stamp: 'unset',
        args: ['--mode', 'apply'],
      });

      then('it refuses, exit 2', () => {
        expect(res.status).toEqual(2);
        expect(res.stdout).not.toContain('automerge enabled');
      });

      then(
        'why it was refused sits under the error, one fact per branch',
        () => {
          expect(res.stdout).toContain(
            [
              '   └─ ✋ ConstraintError: pr #42 has no approval that counts',
              '      └─ no reviews yet',
            ].join('\n'),
          );
        },
      );

      then(
        'the 🥥 shows only the act nearest the crew, and names where the rest waits',
        () => {
          expect(res.stdout).toContain(
            [
              '🥥 did you know?',
              '   ├─ ask for a review: its approval grants the release',
              '   └─ other ways to grant it: rhx git.release.uses get',
            ].join('\n'),
          );
          // the stamp and the commit-grant note wait behind uses get
          expect(res.stdout).not.toContain('git.release.uses set --quant 1');
          expect(res.stdout).not.toContain('a commit grant never ships');
        },
      );

      then('the output matches the snapshot', () => {
        expect(asSnapshotReadyWithAnsi(res.stdout)).toMatchSnapshot();
      });
    });
  });

  given('[case2b] a pr with no review and a one-use stamp', () => {
    when('[t0] apply into main', () => {
      const res = useScene({
        scene: { branch: 'feat', featPr: 'passed:wout-automerge' },
        slug: 'no-review-with-stamp',
        stamp: 1,
        args: ['--mode', 'apply'],
      });

      then('the stamp rules apply: it ships and spends the use', () => {
        expect(res.status).toEqual(0);
        expect(res.stdout).toContain('├─ one release stamp was spent');
        expect(res.stdout).toContain('├─ release stamps left: 0');
        expect(res.stdout).toContain('├─ --watch and --retry spend none');
        expect(res.stdout).not.toContain('granted this release');
        expect(res.stdout).not.toContain('🐚 release stamp');
        expect(res.stampAfter).toMatchObject({ uses: 0 });
      });

      then('the output matches the snapshot', () => {
        expect(asSnapshotReadyWithAnsi(res.stdout)).toMatchSnapshot();
      });
    });
  });

  given('[case3] a pr approved only by a bot', () => {
    when('[t0] apply into main with no stamp', () => {
      const res = useScene({
        scene: { ...SCENE_APPROVED, featPrReviews: REVIEWS_APPROVED_BY_BOT },
        slug: 'bot-approval',
        stamp: 'unset',
        args: ['--mode', 'apply'],
      });

      then('the bot approval does not count: it refuses, exit 2', () => {
        expect(res.status).toEqual(2);
        expect(res.stdout).toContain(
          '      └─ the approval by @reef-review[bot] does not count, since it is a bot',
        );
        expect(res.stdout).not.toContain('automerge enabled');
      });

      then('the output matches the snapshot', () => {
        expect(asSnapshotReadyWithAnsi(res.stdout)).toMatchSnapshot();
      });
    });
  });

  given('[case3b] a pr approved only by a seaturtle roster account', () => {
    when('[t0] apply into main with no stamp', () => {
      const res = useScene({
        scene: { ...SCENE_APPROVED, featPrReviews: REVIEWS_APPROVED_BY_ROSTER },
        slug: 'roster-approval',
        stamp: 'unset',
        args: ['--mode', 'apply'],
      });

      then('the robot account does not count: it refuses, exit 2', () => {
        expect(res.status).toEqual(2);
        expect(res.stdout).toContain(
          '      └─ the approval by @ehm-seaturtle does not count, since it is a robot account',
        );
      });

      then('the output matches the snapshot', () => {
        expect(asSnapshotReadyWithAnsi(res.stdout)).toMatchSnapshot();
      });
    });
  });

  given('[case3c] one human approved, another asked for changes', () => {
    when('[t0] apply into main with no stamp', () => {
      const res = useScene({
        scene: {
          ...SCENE_APPROVED,
          featPrReviews: REVIEWS_APPROVED_AND_CHANGES_REQUESTED,
        },
        slug: 'changes-requested',
        stamp: 'unset',
        args: ['--mode', 'apply'],
      });

      then('the change request stands: it refuses, exit 2', () => {
        expect(res.status).toEqual(2);
        expect(res.stdout).toContain('changes requested by @tide-warden');
      });

      then('the output matches the snapshot', () => {
        expect(asSnapshotReadyWithAnsi(res.stdout)).toMatchSnapshot();
      });
    });
  });

  given('[case3d] a pr approved only by a human with no repo authority', () => {
    when('[t0] apply into main with no stamp', () => {
      const res = useScene({
        scene: {
          ...SCENE_APPROVED,
          featPrReviews: REVIEWS_APPROVED_BY_CONTRIBUTOR,
        },
        slug: 'contributor-approval',
        stamp: 'unset',
        args: ['--mode', 'apply'],
      });

      then('the approval does not count: it refuses, exit 2', () => {
        expect(res.status).toEqual(2);
        expect(res.stdout).toContain(
          '      └─ the approval by @kelp-drifter does not count, since its author has no authority on the repo (association: contributor)',
        );
        expect(res.stdout).not.toContain('release grant\n');
      });

      then('the output matches the snapshot', () => {
        expect(asSnapshotReadyWithAnsi(res.stdout)).toMatchSnapshot();
      });
    });
  });

  given('[case3e] a pr approved only by a since-deleted account', () => {
    when('[t0] apply into main with no stamp', () => {
      const res = useScene({
        scene: {
          ...SCENE_APPROVED,
          featPrReviews: REVIEWS_APPROVED_BY_DELETED,
        },
        slug: 'deleted-approval',
        stamp: 'unset',
        args: ['--mode', 'apply'],
      });

      then('the approval does not count: it refuses, exit 2', () => {
        expect(res.status).toEqual(2);
        expect(res.stdout).toContain(
          '      └─ the approval by a deleted account does not count, since the account was deleted',
        );
      });

      then('the output matches the snapshot', () => {
        expect(asSnapshotReadyWithAnsi(res.stdout)).toMatchSnapshot();
      });
    });
  });

  given('[case4] an approved pr under a global release block', () => {
    when('[t0] apply into main with no stamp', () => {
      const res = useScene({
        scene: SCENE_APPROVED,
        slug: 'approval-global-block',
        stamp: 'unset',
        global: 'blocked',
        args: ['--mode', 'apply'],
      });

      then('the global block stands: it refuses, exit 2', () => {
        expect(res.status).toEqual(2);
        expect(res.stdout).toContain('releases blocked globally');
        expect(res.stdout).not.toContain('automerge enabled');
      });

      then('the local level is granted, so it is not named', () => {
        expect(res.stdout).not.toContain('no release grant on this tree');
      });

      then('the output matches the snapshot', () => {
        expect(asSnapshotReadyWithAnsi(res.stdout)).toMatchSnapshot();
      });
    });
  });

  given('[case7] an approved pr in a tree whose org stops the release', () => {
    when('[t0] the org is named and blocks releases, apply into main', () => {
      const res = useScene({
        scene: SCENE_APPROVED,
        slug: 'approval-org-blocked',
        stamp: 'unset',
        org: 'blocked',
        args: ['--mode', 'apply'],
      });

      then('the org level stands: it refuses, exit 2', () => {
        expect(res.status).toEqual(2);
        expect(res.stdout).not.toContain('automerge enabled');
        expect(res.stdout).toContain('git.release.uses allow --org ehmpathy');
      });

      then('the output matches the snapshot', () => {
        expect(asSnapshotReadyWithAnsi(res.stdout)).toMatchSnapshot();
      });
    });

    when('[t1] the org is unnamed (no keyrack.yml), apply into main', () => {
      const res = useScene({
        scene: SCENE_APPROVED,
        slug: 'approval-org-unset',
        stamp: 'unset',
        org: 'unset',
        args: ['--mode', 'apply'],
      });

      then('the org level stands: it refuses, exit 2', () => {
        expect(res.status).toEqual(2);
        expect(res.stdout).not.toContain('automerge enabled');
        expect(res.stdout).not.toContain('no release grant on this tree');
      });

      then('the output matches the snapshot', () => {
        expect(asSnapshotReadyWithAnsi(res.stdout)).toMatchSnapshot();
      });
    });
  });

  given('[case6] an approval on an older commit, then a push', () => {
    when('[t0] apply into main with no stamp', () => {
      const res = useScene({
        scene: {
          ...SCENE_APPROVED,
          featPrReviews: REVIEWS_APPROVED_ON_OLDER_COMMIT,
        },
        slug: 'approval-before-push',
        stamp: 'unset',
        args: ['--mode', 'apply'],
      });

      then(
        'the approval stands across the push: it ships, no stamp spent',
        () => {
          expect(res.status).toEqual(0);
          expect(res.stdout).toContain('automerge enabled');
          expect(res.stdout).not.toContain('older commit');
          expect(res.stampAfter).toBeNull();
        },
      );

      then('the merge pins the head that was read', () => {
        // the mock gh refuses any pin that is not the pr head; exit 0 proves it
        expect(res.stdout).toContain(MOCK_FEAT_HEAD_SHA.slice(0, 7));
      });

      then('the output matches the snapshot', () => {
        expect(asSnapshotReadyWithAnsi(res.stdout)).toMatchSnapshot();
      });
    });

    when('[t1] the same approver asks for changes since', () => {
      const res = useScene({
        scene: {
          ...SCENE_APPROVED,
          featPrReviews: [
            ...REVIEWS_APPROVED_ON_OLDER_COMMIT,
            {
              ...REVIEWS_APPROVED_BY_HUMAN[0]!,
              state: 'CHANGES_REQUESTED',
              submitted_at: '[time:2]',
            },
          ],
        },
        slug: 'approval-then-own-change-request',
        stamp: 'unset',
        args: ['--mode', 'apply'],
      });

      then('the approval no longer stands: it refuses, exit 2', () => {
        expect(res.status).toEqual(2);
        expect(res.stdout).toContain('changes requested by @reef-keeper');
      });

      then('the output matches the snapshot', () => {
        expect(asSnapshotReadyWithAnsi(res.stdout)).toMatchSnapshot();
      });
    });

    when('[t2] github marks the approval dismissed', () => {
      const res = useScene({
        scene: {
          ...SCENE_APPROVED,
          featPrReviews: [
            { ...REVIEWS_APPROVED_ON_OLDER_COMMIT[0]!, state: 'DISMISSED' },
          ],
        },
        slug: 'approval-dismissed',
        stamp: 'unset',
        args: ['--mode', 'apply'],
      });

      then('the approval no longer stands: it refuses, exit 2', () => {
        expect(res.status).toEqual(2);
        expect(res.stdout).toContain(
          'the review by @reef-keeper was dismissed',
        );
      });

      then('the output matches the snapshot', () => {
        expect(asSnapshotReadyWithAnsi(res.stdout)).toMatchSnapshot();
      });
    });
  });

  given('[case9] the reviews cannot be read', () => {
    when('[t0] apply into main with no stamp', () => {
      const res = useScene({
        scene: { ...SCENE_APPROVED, featPrReviews: 'read-fails' },
        slug: 'reviews-unread-no-stamp',
        stamp: 'unset',
        args: ['--mode', 'apply'],
      });

      then('it halts as a malfunction, exit 1, and names the retry', () => {
        expect(res.status).toEqual(1);
        expect(res.stdout).toContain(
          '💥 MalfunctionError: the reviews on pr #42 could not be read',
        );
        expect(res.stdout).toContain('run the same command again');
        expect(res.stdout).not.toContain('automerge enabled');
      });

      then('the output matches the snapshot', () => {
        expect(asSnapshotReadyWithAnsi(res.stdout)).toMatchSnapshot();
      });
    });

    when('[t1] apply into main with a one-use stamp', () => {
      const res = useScene({
        scene: { ...SCENE_APPROVED, featPrReviews: 'read-fails' },
        slug: 'reviews-unread-with-stamp',
        stamp: 1,
        args: ['--mode', 'apply'],
      });

      then('it halts before any spend: the stamp is untouched', () => {
        expect(res.status).toEqual(1);
        expect(res.stdout).toContain('no use was spent, no pr was armed');
        expect(res.stampAfter).toMatchObject({ uses: 1 });
      });

      then('the output matches the snapshot', () => {
        expect(asSnapshotReadyWithAnsi(res.stdout)).toMatchSnapshot();
      });
    });

    when('[t2] plan with no stamp', () => {
      const res = useScene({
        scene: { ...SCENE_APPROVED, featPrReviews: 'read-fails' },
        slug: 'reviews-unread-plan',
        stamp: 'unset',
        args: ['--mode', 'plan'],
      });

      then('the plan stays soft: it names the cause and exits 0', () => {
        expect(res.status).toEqual(0);
        expect(res.stdout).toContain('the reviews on pr #42 could not be read');
      });

      then('the output matches the snapshot', () => {
        expect(asSnapshotReadyWithAnsi(res.stdout)).toMatchSnapshot();
      });
    });
  });

  given('[case9b] the pr of the branch cannot be looked up', () => {
    when('[t0] apply into main with no stamp', () => {
      const res = useScene({
        scene: { ...SCENE_APPROVED, featPrLookupFails: true },
        slug: 'pr-lookup-fails-no-stamp',
        stamp: 'unset',
        args: ['--mode', 'apply'],
      });

      then(
        'it halts as a malfunction, exit 1, never as a stamp refusal',
        () => {
          expect(res.status).toEqual(1);
          expect(res.stdout).toContain(
            "💥 MalfunctionError: the pr of branch 'turtle/feature-x' could not be read",
          );
          expect(res.stdout).toContain('run the same command again');
          expect(res.stdout).not.toContain('no release grant on this tree');
        },
      );

      then('the output matches the snapshot', () => {
        expect(asSnapshotReadyWithAnsi(res.stdout)).toMatchSnapshot();
      });
    });

    when('[t1] plan with no stamp', () => {
      const res = useScene({
        scene: { ...SCENE_APPROVED, featPrLookupFails: true },
        slug: 'pr-lookup-fails-plan',
        stamp: 'unset',
        args: ['--mode', 'plan'],
      });

      then(
        'the preview names the lookup fault, as it names a fault of the reviews read',
        () => {
          // exit 1 is the extant pr-status lookup of the plan, not the approval read:
          // the plan cannot render a pr it cannot find. "plan stays soft" (F9) covers
          // only a fault of the reviews read, pinned in [case9][t2] with exit 0
          expect(res.status).toEqual(1);
          expect(res.stdout).toContain(
            "the pr of branch 'turtle/feature-x' could not be read",
          );
          expect(res.stdout).toContain(
            "apply would refuse: the pr of branch 'turtle/feature-x' could not be read",
          );
        },
      );

      then('the output matches the snapshot', () => {
        expect(asSnapshotReadyWithAnsi(res.stdout)).toMatchSnapshot();
      });
    });
  });

  given('[case10] --from main, with the feature pr approved', () => {
    when('[t0] apply --from main --into prod with no stamp', () => {
      const res = useScene({
        scene: { ...SCENE_APPROVED, releasePr: 'passed:wout-automerge' },
        slug: 'from-main-approval',
        stamp: 'unset',
        args: [
          '--from',
          'main',
          '--into',
          'prod',
          '--mode',
          'apply',
          '--why',
          'hotfix of the reef sensor',
        ],
      });

      then('no approval is read: the stamp rules refuse as today', () => {
        expect(res.status).toEqual(2);
        expect(res.stdout).toContain(
          '   └─ ✋ ConstraintError: no release grant on this tree',
        );
        // with no pull, the stamp is the act nearest the crew
        expect(res.stdout).toContain(
          [
            '🥥 did you know?',
            '   ├─ a sponsor grants a release stamp: git.release.uses set --quant 1',
            '   └─ other ways to grant it: rhx git.release.uses get',
          ].join('\n'),
        );
        expect(res.stdout).not.toContain('approval');
      });

      then('the output matches the snapshot', () => {
        expect(asSnapshotReadyWithAnsi(res.stdout)).toMatchSnapshot();
      });
    });
  });

  // ============================================================================
  // plan
  // ============================================================================

  given('[case5] a plan on an approved pr with no stamp', () => {
    when('[t0] plan into main', () => {
      const res = useScene({
        scene: SCENE_APPROVED,
        slug: 'plan-approved',
        stamp: 'unset',
        args: [],
      });

      then('the preview finds naught to warn of', () => {
        expect(res.status).toEqual(0);
        expect(res.stdout).not.toContain('apply would refuse');
      });

      then('the output matches the snapshot', () => {
        expect(asSnapshotReadyWithAnsi(res.stdout)).toMatchSnapshot();
      });
    });
  });

  given('[case5b] a plan on an unapproved pr with no stamp', () => {
    when('[t0] plan into main', () => {
      const res = useScene({
        scene: { branch: 'feat', featPr: 'passed:wout-automerge' },
        slug: 'plan-unapproved',
        stamp: 'unset',
        args: [],
      });

      then('the preview names the review cause, and plan still exits 0', () => {
        expect(res.status).toEqual(0);
        expect(res.stdout).toContain(
          [
            '🥥 did you know?',
            '   ├─ apply would refuse: pr #42 has no approval that counts',
            '   │  └─ no reviews yet',
            '   └─ see each level: rhx git.release.uses get',
          ].join('\n'),
        );
      });

      then('the output matches the snapshot', () => {
        expect(asSnapshotReadyWithAnsi(res.stdout)).toMatchSnapshot();
      });
    });
  });

  given('[case5c] a plan on an approved pr under a global block', () => {
    when('[t0] plan into main', () => {
      const res = useScene({
        scene: SCENE_APPROVED,
        slug: 'plan-approved-global-block',
        stamp: 'unset',
        global: 'blocked',
        args: [],
      });

      then('the preview names only the global block', () => {
        expect(res.status).toEqual(0);
        expect(res.stdout).toContain(
          'apply would refuse: releases blocked globally',
        );
        expect(res.stdout).not.toContain('no release grant on this tree');
      });

      then('the output matches the snapshot', () => {
        expect(asSnapshotReadyWithAnsi(res.stdout)).toMatchSnapshot();
      });
    });
  });

  // ============================================================================
  // git.release.uses get
  // ============================================================================

  given(
    '[case8] git.release.uses get on a feature branch with no stamp',
    () => {
      when('[t0] get reads the meter', () => {
        const res = useScene({
          scene: { branch: 'feat', featPr: 'passed:wout-automerge' },
          slug: 'uses-get-feature',
          stamp: 'unset',
          executable: USES_PATH,
          args: ['get'],
        });

        then(
          'the local line names every way to grant it, the approval first and the stamp among them',
          () => {
            expect(res.stdout).toContain(
              [
                '├─ local: unset',
                '   │  ├─ ways to grant it',
                "   │  │  ├─ an approval of this branch's pr",
                '   │  │  ├─ a release stamp, from a sponsor: rhx git.release.uses set --quant 1',
                '   │  │  └─ every release, from a sponsor: rhx git.release.uses allow',
                '   │  └─ a commit grant never ships',
              ].join('\n'),
            );
          },
        );

        then('the verdict counts no stamp block against the branch', () => {
          expect(res.stdout).toContain(
            "verdict: can ship once this branch's pr is approved",
          );
          expect(res.stdout).not.toContain('a sponsor lifts each level');
        });

        then('the output matches the snapshot', () => {
          expect(asSnapshotReadyWithAnsi(res.stdout)).toMatchSnapshot();
        });
      });
    },
  );

  given(
    '[case8c] git.release.uses get on a feature branch, no stamp, org with no release config',
    () => {
      when('[t0] get reads the meter', () => {
        const res = useScene({
          scene: { branch: 'feat', featPr: 'passed:wout-automerge' },
          slug: 'uses-get-feature-org-unset',
          stamp: 'unset',
          org: 'unset',
          executable: USES_PATH,
          args: ['get'],
        });

        then('the verdict names the org alone', () => {
          expect(res.stdout).toContain(
            "├─ local: unset\n   │  ├─ ways to grant it\n   │  │  ├─ an approval of this branch's pr",
          );
          expect(res.stdout).toContain('verdict: blocked by org');
          expect(res.stdout).not.toContain('blocked by local');
        });

        then(
          'the hint names the keyrack file that names the org, never an `allow --org` that cannot run, and no stamp',
          () => {
            expect(res.stdout).toContain(
              "echo 'org: <org>' > .agent/keyrack.yml",
            );
            expect(res.stdout).not.toContain('git.release.uses allow --org');
            // the lift hint names the org alone; the stamp is a way to grant, listed above it
            const liftHint = res.stdout.split('🥥')[1] ?? '';
            expect(liftHint).not.toContain('git.release.uses set --quant 1');
          },
        );

        then('the output matches the snapshot', () => {
          expect(asSnapshotReadyWithAnsi(res.stdout)).toMatchSnapshot();
        });
      });
    },
  );

  given(
    '[case8d] git.release.uses get on a feature branch with a spent stamp',
    () => {
      when('[t0] get reads the meter', () => {
        const res = useScene({
          scene: { branch: 'feat', featPr: 'passed:wout-automerge' },
          slug: 'uses-get-feature-spent',
          stamp: 0,
          executable: USES_PATH,
          args: ['get'],
        });

        then(
          'the local line keeps its count and names the approval grant',
          () => {
            expect(res.stdout).toContain(
              "├─ local: 0 left\n   │  ├─ ways to grant it\n   │  │  ├─ an approval of this branch's pr",
            );
            expect(res.stdout).toContain(
              "verdict: can ship once this branch's pr is approved",
            );
          },
        );

        then('the output matches the snapshot', () => {
          expect(asSnapshotReadyWithAnsi(res.stdout)).toMatchSnapshot();
        });
      });
    },
  );

  given(
    '[case8e] git.release.uses get on a feature branch with a global block',
    () => {
      when('[t0] get reads the meter', () => {
        const res = useScene({
          scene: { branch: 'feat', featPr: 'passed:wout-automerge' },
          slug: 'uses-get-feature-global-block',
          stamp: 'unset',
          global: 'blocked',
          executable: USES_PATH,
          args: ['get'],
        });

        then(
          'the verdict names the global level alone, and the hint lifts it',
          () => {
            expect(res.stdout).toContain('verdict: blocked by global');
            expect(res.stdout).not.toContain('blocked by local');
            expect(res.stdout).toContain('git.release.uses allow --global');
            // the lift hint names the global level alone, never the stamp
            expect(res.stdout.split('🥥')[1] ?? '').not.toContain(
              'git.release.uses set --quant 1',
            );
          },
        );

        then('the output matches the snapshot', () => {
          expect(asSnapshotReadyWithAnsi(res.stdout)).toMatchSnapshot();
        });
      });
    },
  );

  given(
    '[case8f] git.release.uses get on a feature branch with an org that blocks releases',
    () => {
      when('[t0] get reads the meter', () => {
        const res = useScene({
          scene: { branch: 'feat', featPr: 'passed:wout-automerge' },
          slug: 'uses-get-feature-org-blocked',
          stamp: 'unset',
          org: 'blocked',
          executable: USES_PATH,
          args: ['get'],
        });

        then('the verdict names the org alone, and the hint lifts it', () => {
          expect(res.stdout).toContain('verdict: blocked by org');
          expect(res.stdout).not.toContain('blocked by local');
          expect(res.stdout).toContain('git.release.uses allow --org ehmpathy');
          // the lift hint names the org level alone, never the stamp
          expect(res.stdout.split('🥥')[1] ?? '').not.toContain(
            'git.release.uses set --quant 1',
          );
        });

        then('the output matches the snapshot', () => {
          expect(asSnapshotReadyWithAnsi(res.stdout)).toMatchSnapshot();
        });
      });
    },
  );

  given(
    '[case8g] git.release.uses get on a feature branch with a damaged org meter',
    () => {
      when('[t0] get reads the meter', () => {
        const res = useScene({
          scene: { branch: 'feat', featPr: 'passed:wout-automerge' },
          slug: 'uses-get-feature-org-corrupt',
          stamp: 'unset',
          org: 'corrupt',
          executable: USES_PATH,
          args: ['get'],
        });

        then('the damage is named, and no stamp is asked for', () => {
          expect(res.stdout).toContain('verdict: blocked by org');
          // the damage note is the remedy; no lift hint asks for a stamp
          expect(res.stdout).not.toContain('a sponsor lifts each level');
        });

        then('the output matches the snapshot', () => {
          expect(asSnapshotReadyWithAnsi(res.stdout)).toMatchSnapshot();
        });
      });
    },
  );

  given(
    '[case8h] git.release.uses get on a feature branch with a damaged global meter',
    () => {
      when('[t0] get reads the meter', () => {
        const res = useScene({
          scene: { branch: 'feat', featPr: 'passed:wout-automerge' },
          slug: 'uses-get-feature-global-corrupt',
          stamp: 'unset',
          global: 'corrupt',
          executable: USES_PATH,
          args: ['get'],
        });

        then('it fails closed on global, and no stamp is asked for', () => {
          expect(res.stdout).toContain('global: blocked (file corrupt)');
          expect(res.stdout).toContain('verdict: blocked by global');
          // the damage note is the remedy; no lift hint asks for a stamp
          expect(res.stdout).not.toContain('a sponsor lifts each level');
        });

        then('the output matches the snapshot', () => {
          expect(asSnapshotReadyWithAnsi(res.stdout)).toMatchSnapshot();
        });
      });
    },
  );

  given('[case5d] a plan on an unapproved pr under a global block', () => {
    when('[t0] plan into main', () => {
      const res = useScene({
        scene: { branch: 'feat', featPr: 'passed:wout-automerge' },
        slug: 'plan-unapproved-global-block',
        stamp: 'unset',
        global: 'blocked',
        args: [],
      });

      then(
        'the preview names the global block alone: no approval would lift it',
        () => {
          expect(res.status).toEqual(0);
          expect(res.stdout).toContain(
            'apply would refuse: releases blocked globally',
          );
          expect(res.stdout).not.toContain('approval');
        },
      );

      then('the output matches the snapshot', () => {
        expect(asSnapshotReadyWithAnsi(res.stdout)).toMatchSnapshot();
      });
    });
  });

  given(
    '[case8b] git.release.uses get on the default branch with no stamp',
    () => {
      when('[t0] get reads the meter', () => {
        const res = useScene({
          scene: { branch: 'main' },
          slug: 'uses-get-main',
          stamp: 'unset',
          executable: USES_PATH,
          args: ['get'],
        });

        then('the local line and verdict read as today', () => {
          expect(res.stdout).toContain('local: unset (blocked)');
          expect(res.stdout).toContain('verdict: blocked by local');
          expect(res.stdout).toContain('git.release.uses set --quant 1');
        });

        then('the output matches the snapshot', () => {
          expect(asSnapshotReadyWithAnsi(res.stdout)).toMatchSnapshot();
        });
      });
    },
  );
});
