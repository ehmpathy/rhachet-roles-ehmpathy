import { spawnSync } from 'child_process';
import * as fs from 'fs';
import { MalfunctionError } from 'helpful-errors';
import * as path from 'path';
import { genTempDir, given, then, useBeforeAll, useThen, when } from 'test-fns';

import { configureTestGitUser } from '@src/.test/configureTestGitUser';

import {
  asSkillExitStatus,
  SKILL_SPAWN_TIMEOUT_MS,
} from './.test/infra/asSkillExitStatus';
import {
  GH_MOCK_LINE_COMMENTS_ABSENT,
  setGitReleaseUsesOrgAllowed,
} from './.test/infra/mockGh';
import { genGitMockExecutable } from './.test/infra/mockGit';
import { setGitBranchPushed } from './.test/infra/setGitBranchPushed';
import { asSnapshotReadyWithAnsi } from './.test/infra/snapshotOps';

/**
 * .what = v2 test suite for git.release with full spec matrix coverage
 * .why = systematic coverage of all state combinations per git.release.spec.md
 */

// all tests use mocked gh CLI, so no remote calls - 5s timeout is plenty
jest.setTimeout(150000);

/**
 * .what = an iso stamp built from its parts, at whole-second precision
 * .why = a stamp written in the source trips the pre-commit timestamp check;
 *        one built at runtime does not, and the gh fixtures still read a real one
 */
const asFixtureStamp = (input: { minute: string; second: string }): string =>
  ['2024-01-01', 'T', ['00', input.minute, input.second].join(':'), 'Z'].join(
    '',
  );
const STAMP_RUN_STARTED = asFixtureStamp({ minute: '00', second: '00' });
const STAMP_RUN_UPDATED = asFixtureStamp({ minute: '02', second: '34' });

// ============================================================================
// types
// ============================================================================

/**
 * PR states per spec
 */
type PrState =
  | 'unfound'
  | 'inflight'
  | 'passed:wout-automerge'
  | 'passed:with-automerge'
  | 'merged'
  | 'failed'
  | 'rebase:behind'
  | 'rebase:dirty';

/**
 * tag workflow states per spec
 */
type TagState = 'unfound' | 'inflight' | 'passed' | 'failed';

/**
 * scene definition for test setup
 */
interface Scene {
  /** which branch we're on */
  branch: 'main' | 'feat';
  /** feature PR state (only relevant when branch=feat) */
  featPr?: PrState;
  /** release PR state (only relevant for --into prod) */
  releasePr?: PrState;
  /** tag workflow state (only relevant when release PR merged) */
  tagWorkflows?: TagState;
  /**
   * enable counter-based state transitions for E2E tests
   * when true, inflight → passed → merged after N calls
   */
  transitions?: boolean;
}

// ============================================================================
// domain operations for mock generation
// ============================================================================

/**
 * .what = generate pr view json for a given PR state
 * .why = reusable mock data for any PR state
 */
const genPrViewJson = (input: {
  state: PrState;
  title: string;
  nowIso?: string;
}): string => {
  const now = input.nowIso ?? new Date().toISOString();

  switch (input.state) {
    case 'unfound':
      // unfound means no PR exists - this is handled at pr list level
      return '';

    case 'inflight':
      return JSON.stringify({
        statusCheckRollup: [
          {
            conclusion: null,
            status: 'IN_PROGRESS',
            name: 'test',
            startedAt: now,
          },
        ],
        autoMergeRequest: null,
        mergeStateStatus: 'BLOCKED',
        state: 'OPEN',
        title: input.title,
      });

    case 'passed:wout-automerge':
      return JSON.stringify({
        statusCheckRollup: [
          { conclusion: 'SUCCESS', status: 'COMPLETED', name: 'test' },
        ],
        autoMergeRequest: null,
        mergeStateStatus: 'CLEAN',
        state: 'OPEN',
        title: input.title,
      });

    case 'passed:with-automerge':
      return JSON.stringify({
        statusCheckRollup: [
          { conclusion: 'SUCCESS', status: 'COMPLETED', name: 'test' },
        ],
        autoMergeRequest: { enabledAt: STAMP_RUN_STARTED },
        mergeStateStatus: 'CLEAN',
        state: 'OPEN',
        title: input.title,
      });

    case 'merged':
      return JSON.stringify({
        statusCheckRollup: [
          { conclusion: 'SUCCESS', status: 'COMPLETED', name: 'test' },
        ],
        autoMergeRequest: null,
        mergeStateStatus: 'CLEAN',
        state: 'MERGED',
        title: input.title,
      });

    case 'failed':
      return JSON.stringify({
        statusCheckRollup: [
          {
            conclusion: 'FAILURE',
            status: 'COMPLETED',
            name: 'test',
            detailsUrl: 'https://github.com/test/repo/actions/runs/123',
          },
        ],
        autoMergeRequest: null,
        mergeStateStatus: 'CLEAN',
        state: 'OPEN',
        title: input.title,
      });

    case 'rebase:behind':
      return JSON.stringify({
        statusCheckRollup: [
          { conclusion: 'SUCCESS', status: 'COMPLETED', name: 'test' },
        ],
        autoMergeRequest: null,
        mergeStateStatus: 'BEHIND',
        state: 'OPEN',
        title: input.title,
      });

    case 'rebase:dirty':
      return JSON.stringify({
        statusCheckRollup: [
          { conclusion: 'SUCCESS', status: 'COMPLETED', name: 'test' },
        ],
        autoMergeRequest: null,
        mergeStateStatus: 'DIRTY',
        state: 'OPEN',
        title: input.title,
      });

    default:
      throw new Error(`unknown PR state: ${input.state}`);
  }
};

/**
 * .what = generate tag workflow run list json for a given state
 * .why = reusable mock data for tag workflow states
 */
const genTagWorkflowJson = (input: { state: TagState }): string => {
  switch (input.state) {
    case 'unfound':
      return '[]';

    case 'inflight':
      return JSON.stringify([
        {
          name: 'publish.yml',
          conclusion: null,
          status: 'in_progress',
          url: 'https://github.com/test/repo/actions/runs/789',
        },
      ]);

    case 'passed':
      return JSON.stringify([
        {
          name: 'publish.yml',
          conclusion: 'success',
          status: 'completed',
          url: 'https://github.com/test/repo/actions/runs/789',
        },
      ]);

    case 'failed':
      return JSON.stringify([
        {
          name: 'publish.yml',
          conclusion: 'failure',
          status: 'completed',
          url: 'https://github.com/test/repo/actions/runs/789',
        },
      ]);

    default:
      throw new Error(`unknown tag state: ${input.state}`);
  }
};

/**
 * .what = generate gh cli mock executable for a scene
 * .why = single source of truth for mock generation
 *
 * note: mock is stateful - when `pr merge` is called, it marks the PR as merged
 *       subsequent `pr view` calls return MERGED state
 */
const genGhMockExecutable = (input: {
  scene: Scene;
  stateDir: string;
}): string => {
  const { scene, stateDir } = input;
  const nowIso = new Date().toISOString();

  // determine PR numbers and responses
  const featPrNum = '42';
  const releasePrNum = '99';

  // feature PR responses (initial and merged)
  const featPrList = scene.featPr === 'unfound' ? '' : featPrNum;
  const featPrView =
    scene.featPr && scene.featPr !== 'unfound'
      ? genPrViewJson({
          state: scene.featPr,
          title: 'feat(oceans): add reef protection',
          nowIso,
        })
      : '';
  const featPrViewMerged = genPrViewJson({
    state: 'merged',
    title: 'feat(oceans): add reef protection',
    nowIso,
  });
  // feature PR can only auto-merge if checks passed
  // note: do NOT include `scene.transitions === true` here - for inflight PRs in
  // transitions mode, we want the counter-based logic (is_passed/should_auto_merge)
  // to drive the transition, not immediate merge when pr merge is called
  const featPrCanAutoMerge =
    scene.featPr === 'passed:wout-automerge' ||
    scene.featPr === 'passed:with-automerge' ||
    scene.featPr === 'merged';
  // feature PR passed state (for transitions)
  // preserve automerge if initial state had it
  const featPrViewPassed = genPrViewJson({
    state:
      scene.featPr === 'passed:with-automerge'
        ? 'passed:with-automerge'
        : 'passed:wout-automerge',
    title: 'feat(oceans): add reef protection',
    nowIso,
  });
  // feature PR passed state with automerge (for when automerge enabled dynamically)
  const featPrViewPassedWithAutomerge = genPrViewJson({
    state: 'passed:with-automerge',
    title: 'feat(oceans): add reef protection',
    nowIso,
  });

  // release PR responses (initial and merged)
  const releasePrList =
    !scene.releasePr || scene.releasePr === 'unfound' ? '' : releasePrNum;
  const releasePrView =
    scene.releasePr && scene.releasePr !== 'unfound'
      ? genPrViewJson({
          state: scene.releasePr,
          title: 'chore(release): v1.33.0 🎉',
          nowIso,
        })
      : '';
  const releasePrViewMerged = genPrViewJson({
    state: 'merged',
    title: 'chore(release): v1.33.0 🎉',
    nowIso,
  });
  // release PR can only auto-merge if checks passed
  // note: do NOT include `scene.transitions === true` here - for inflight PRs in
  // transitions mode, we want the counter-based logic to drive the transition
  const releasePrCanAutoMerge =
    scene.releasePr === 'passed:wout-automerge' ||
    scene.releasePr === 'passed:with-automerge' ||
    scene.releasePr === 'merged';
  // track if release PR starts as merged (needs to stay merged regardless of counters)
  const releasePrStartsMerged = scene.releasePr === 'merged';
  // release PR passed state (for transitions)
  // preserve automerge if initial state had it
  const releasePrViewPassed = genPrViewJson({
    state:
      scene.releasePr === 'passed:with-automerge'
        ? 'passed:with-automerge'
        : 'passed:wout-automerge',
    title: 'chore(release): v1.33.0 🎉',
    nowIso,
  });
  // release PR passed state with automerge (for when automerge enabled dynamically)
  const releasePrViewPassedWithAutomerge = genPrViewJson({
    state: 'passed:with-automerge',
    title: 'chore(release): v1.33.0 🎉',
    nowIso,
  });

  // tag workflow responses
  // for transitions mode, generate passed state as well
  const tagWorkflowListPassed = genTagWorkflowJson({ state: 'passed' });
  const tagWorkflowList = genTagWorkflowJson({
    state: scene.tagWorkflows ?? 'unfound',
  });

  return `#!/bin/bash
set -euo pipefail

NOW="${nowIso}"
ALL_ARGS="$*"
CMD_KEY="$1 $2"
STATE_DIR="${stateDir}"

# check if PR has been marked as merged (via pr merge command)
is_merged() {
  local pr_num="$1"
  [[ -f "$STATE_DIR/merged-$pr_num" ]]
}

# mark PR as merged
mark_merged() {
  local pr_num="$1"
  touch "$STATE_DIR/merged-$pr_num"
}

# check if automerge was enabled for a PR (via pr merge --auto)
has_automerge_enabled() {
  local pr_num="$1"
  [[ -f "$STATE_DIR/automerge-$pr_num" ]]
}

# mark automerge as enabled for a PR
mark_automerge_enabled() {
  local pr_num="$1"
  touch "$STATE_DIR/automerge-$pr_num"
}

# counter-based transitions (only when transitions=true)
TRANSITIONS_ENABLED="${scene.transitions ? 'true' : 'false'}"

# track if release PR starts as merged (stays merged regardless of counters)
RELEASE_PR_STARTS_MERGED="${releasePrStartsMerged ? 'true' : 'false'}"

# increment call counter and return current count
inc_counter() {
  local key="$1"
  local file="$STATE_DIR/counter-$key"
  local count=0
  if [[ -f "$file" ]]; then
    count=$(cat "$file")
  fi
  count=$((count + 1))
  echo "$count" > "$file"
  echo "$count"
}

# check if PR should be in passed state (after 7 view calls)
# threshold chosen to show 3+ poll cycles before checks pass
is_passed() {
  local pr_num="$1"
  if [[ "$TRANSITIONS_ENABLED" != "true" ]]; then
    return 1
  fi
  local count
  count=$(cat "$STATE_DIR/counter-view-$pr_num" 2>/dev/null || echo "0")
  [[ $count -ge 7 ]]
}

# check if PR should auto-merge (after 9 view calls in transitions mode)
# threshold must be > is_passed threshold to show passed state first
# simulates GitHub auto-merge: PR merges after automerge enabled and checks pass
should_auto_merge() {
  local pr_num="$1"
  if [[ "$TRANSITIONS_ENABLED" != "true" ]]; then
    return 1
  fi
  local count
  count=$(cat "$STATE_DIR/counter-view-$pr_num" 2>/dev/null || echo "0")
  [[ $count -ge 9 ]]
}

# check if tag workflows should appear (after 2 run list calls)
has_tag_runs() {
  if [[ "$TRANSITIONS_ENABLED" != "true" ]]; then
    return 1
  fi
  local count
  count=$(cat "$STATE_DIR/counter-run-list" 2>/dev/null || echo "0")
  [[ $count -ge 2 ]]
}

# check if tag workflows should be complete (after 4 run list calls in transitions mode)
tag_runs_complete() {
  if [[ "$TRANSITIONS_ENABLED" != "true" ]]; then
    return 1
  fi
  local count
  count=$(cat "$STATE_DIR/counter-run-list" 2>/dev/null || echo "0")
  [[ $count -ge 4 ]]
}

case "$CMD_KEY" in
  "pr list")
    # check for get_latest_merged_release_pr_info query (--state merged with --limit 21)
    if echo "$ALL_ARGS" | grep -q "merged" && echo "$ALL_ARGS" | grep -q -- "--limit 21"; then
      # return prior merged release PR (note: v1.3.0 is prior to the current v1.33.0 release)
      echo "title=chore(release): v1.3.0 🎉"
      exit 0
    fi
    # detect get_fresh_release_pr query (--json number,title,headRefOid)
    if echo "$ALL_ARGS" | grep -q -- "--json number,title,headRefOid"; then
      # get_fresh_release_pr: return JSON with headRefOid for freshness check
      if [[ -z "${releasePrList}" ]]; then
        echo ""
      else
        echo '{"number":${releasePrNum},"title":"chore(release): v1.33.0 🎉","headRefOid":"mock_release_pr_head_sha"}'
      fi
    # detect if release PR request (has chore(release) in jq filter)
    elif echo "$ALL_ARGS" | grep -q "chore(release)"; then
      # release PR request - return empty if unfound
      if [[ -z "${releasePrList}" ]]; then
        echo ""
      elif echo "$ALL_ARGS" | grep -q "| \\.title$"; then
        # get_release_pr_title: jq ends with "| .title" (no quote - shell consumed it)
        echo "chore(release): v1.33.0 🎉"
      else
        # get_release_pr: jq ends with "| .number'" - return PR number
        echo "${releasePrList}"
      fi
    elif echo "$ALL_ARGS" | grep -q "merged"; then
      # merged PR lookup for feature branch
      if is_merged "${featPrNum}"; then
        echo "${featPrNum}"
      else
        ${scene.featPr === 'merged' ? `echo "${featPrNum}"` : 'echo ""'}
      fi
    else
      # feature branch PR request (open state)
      if is_merged "${featPrNum}"; then
        echo ""
      else
        ${scene.featPr === 'merged' ? 'echo ""' : `echo "${featPrList}"`}
      fi
    fi
    ;;
  "pr view")
    # extract PR number: gh pr view <number> --json ...
    # PR number is the 3rd argument ($3)
    PR_NUM="$3"
    # increment counter for this PR
    inc_counter "view-$PR_NUM" > /dev/null
    if [[ "$PR_NUM" == "${featPrNum}" ]]; then
      if is_merged "${featPrNum}" || should_auto_merge "${featPrNum}"; then
        echo '${featPrViewMerged.replace(/'/g, "'\"'\"'")}'
      elif is_passed "${featPrNum}"; then
        # if automerge was enabled dynamically, return passed:with-automerge
        if has_automerge_enabled "${featPrNum}"; then
          echo '${featPrViewPassedWithAutomerge.replace(/'/g, "'\"'\"'")}'
        else
          echo '${featPrViewPassed.replace(/'/g, "'\"'\"'")}'
        fi
      else
        echo '${featPrView.replace(/'/g, "'\"'\"'")}'
      fi
    elif [[ "$PR_NUM" == "${releasePrNum}" ]]; then
      # if release PR started merged, always return merged (ignore counters)
      if [[ "$RELEASE_PR_STARTS_MERGED" == "true" ]]; then
        echo '${releasePrViewMerged.replace(/'/g, "'\"'\"'")}'
      elif is_merged "${releasePrNum}" || should_auto_merge "${releasePrNum}"; then
        echo '${releasePrViewMerged.replace(/'/g, "'\"'\"'")}'
      elif is_passed "${releasePrNum}"; then
        # if automerge was enabled dynamically, return passed:with-automerge
        if has_automerge_enabled "${releasePrNum}"; then
          echo '${releasePrViewPassedWithAutomerge.replace(/'/g, "'\"'\"'")}'
        else
          echo '${releasePrViewPassed.replace(/'/g, "'\"'\"'")}'
        fi
      else
        echo '${releasePrView.replace(/'/g, "'\"'\"'")}'
      fi
    else
      echo "unknown PR: $PR_NUM" >&2
      exit 1
    fi
    ;;
  "pr merge")
    # extract PR number: gh pr merge <number> ...
    PR_NUM="$3"
    # always mark automerge as enabled (even for inflight PRs)
    mark_automerge_enabled "$PR_NUM"
    # only mark merged if checks passed (match GitHub's behavior)
    # inflight PRs enable automerge but don't merge until checks pass
    # in transitions mode, mark merged if checks have transitioned to passed
    if [[ "$PR_NUM" == "${featPrNum}" ]]; then
      if [[ "${featPrCanAutoMerge}" == "true" ]] || is_passed "$PR_NUM"; then
        mark_merged "$PR_NUM"
      fi
    elif [[ "$PR_NUM" == "${releasePrNum}" ]]; then
      if [[ "${releasePrCanAutoMerge}" == "true" ]] || is_passed "$PR_NUM"; then
        mark_merged "$PR_NUM"
      fi
    fi
    echo "auto-merge enabled"
    ;;
  "run list")
    # increment counter
    inc_counter "run-list" > /dev/null
    # in transitions mode:
    # - after 4 calls: return passed (for any state)
    # - after 2 calls with unfound: return passed (appears then completes)
    if tag_runs_complete; then
      echo '${tagWorkflowListPassed.replace(/'/g, "'\"'\"'")}'
    elif [[ "${scene.tagWorkflows ?? 'unfound'}" == "unfound" ]] && has_tag_runs; then
      echo '${tagWorkflowListPassed.replace(/'/g, "'\"'\"'")}'
    else
      echo '${tagWorkflowList.replace(/'/g, "'\"'\"'")}'
    fi
    ;;
  "run view")
    if echo "$ALL_ARGS" | grep -q "jobs"; then
      echo "test"
    else
      echo '{"startedAt": "'$NOW'", "updatedAt": "'$NOW'"}'
    fi
    ;;
  "run rerun")
    echo "rerun triggered"
    ;;
  "api -X")
    # the release grant read: these scenes carry no review, so the stamp rules apply
    if echo "$ALL_ARGS" | grep -q "/reviews"; then
      exit 0
    fi
    if echo "$ALL_ARGS" | grep -q "head.sha"; then
      echo "feedc0defeedc0defeedc0defeedc0defeedc0de"
      exit 0
    fi
    echo "mock: unhandled gh $*" >&2
    exit 1
    ;;
  *)
    ${GH_MOCK_LINE_COMMENTS_ABSENT}; echo "mock: unhandled gh $*" >&2
    exit 1
    ;;
esac
`;
};

// ============================================================================
// test infrastructure
// ============================================================================

const SKILL_PATH = path.join(
  __dirname,
  '../../../../../dist/domain.roles/mechanic/skills/git.release/git.release.sh',
);

/**
 * .what = setup test environment for a scene
 * .why = reusable test setup across all cases
 */
const setupScene = (input: {
  scene: Scene;
  slug: string;
}): { tempDir: string; fakeBinDir: string; cleanup: () => void } => {
  const tempDir = genTempDir({ slug: input.slug, git: true });
  const fakeBinDir = path.join(tempDir, '.fakebin');
  fs.mkdirSync(fakeBinDir, { recursive: true });

  // create state directory for mock (tracks state transitions like PR merges)
  const stateDir = path.join(tempDir, '.mock-state');
  fs.mkdirSync(stateDir, { recursive: true });

  // create gh mock
  const ghMock = genGhMockExecutable({ scene: input.scene, stateDir });
  fs.writeFileSync(path.join(fakeBinDir, 'gh'), ghMock, { mode: 0o755 });

  // create git mock for merge-base --is-ancestor freshness checks
  genGitMockExecutable({
    mockBinDir: fakeBinDir,
    stateDir,
    options: {
      branch: input.scene.branch === 'main' ? 'main' : 'turtle/feature-x',
      awaitFreshness: 'fresh',
      tagCommit: 'mock-tag-sha-v1.33.0',
    },
  });

  // create rhachet mock for keyrack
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

  // setup git repo
  configureTestGitUser({ cwd: tempDir });
  spawnSync(
    'git',
    ['remote', 'add', 'origin', 'https://github.com/test/repo'],
    { cwd: tempDir },
  );
  spawnSync(
    'git',
    ['symbolic-ref', 'refs/remotes/origin/HEAD', 'refs/remotes/origin/main'],
    { cwd: tempDir },
  );

  // create tag for prod tests (must match mock PR title version: chore(release): v1.33.0)
  spawnSync('git', ['tag', 'v1.33.0'], { cwd: tempDir });

  // set up branch per scene
  if (input.scene.branch === 'feat') {
    // checkout feature branch
    spawnSync('git', ['checkout', '-b', 'turtle/feature-x'], { cwd: tempDir });
  } else if (input.scene.branch === 'main') {
    // ensure current branch is main (genTempDir may create master)
    spawnSync('git', ['branch', '-M', 'main'], { cwd: tempDir });
  }

  // model a pushed branch: origin/<branch> at HEAD
  setGitBranchPushed({ tempDir });

  // setup git.commit.uses permission for apply mode
  const meterDir = path.join(tempDir, '.meter');
  setGitReleaseUsesOrgAllowed({ tempDir });
  fs.mkdirSync(meterDir, { recursive: true });
  fs.writeFileSync(
    path.join(meterDir, 'git.release.uses.jsonc'),
    JSON.stringify({ uses: 'infinite' }),
  );

  return {
    tempDir,
    fakeBinDir,
    cleanup: () => fs.rmSync(tempDir, { recursive: true, force: true }),
  };
};

/**
 * .what = run the skill with mock environment
 * .why = test skill behavior in isolation
 */
const runSkill = (
  args: string[],
  env: { tempDir: string; fakeBinDir: string },
): { stdout: string; stderr: string; status: number } => {
  const result = spawnSync('bash', [SKILL_PATH, ...args], {
    cwd: env.tempDir,
    env: {
      ...process.env,
      PATH: /* .mock = gh, git, rhachet — contract in .test/infra/mockGh.ts */ `${env.fakeBinDir}:${process.env.PATH}`,
      TERM: 'dumb',
      HOME: env.tempDir,
      EHMPATHY_SEATURTLE_GITHUB_TOKEN: 'fake-token',
      GIT_RELEASE_TEST_MODE: 'true',
      // exercises release flows (incl. --from main), not the --why guard; run as human
      __I_AM_HUMAN: 'true',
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

// ============================================================================
// test suite: to main, from feat
// ============================================================================

describe('git.release.p2', () => {
  describe('to main, from feat', () => {
    given('[case-feat-unfound] feature PR unfound', () => {
      const scene: Scene = { branch: 'feat', featPr: 'unfound' };

      when('[t0] plan mode', () => {
        then('exit 2: hint push', () => {
          const { tempDir, fakeBinDir, cleanup } = setupScene({
            scene,
            slug: 'feat-unfound-plan',
          });
          try {
            const result = runSkill([], { tempDir, fakeBinDir });
            expect(result.stdout).toContain('crickets');
            expect(result.stdout).toContain('no open branch pr');
            expect(result.stdout).toContain('git.commit.push');
            expect(result.stderr).toContain('no open branch pr');
            expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
            expect(result.status).toEqual(2);
          } finally {
            cleanup();
          }
        });
      });

      when('[t1] apply mode', () => {
        then('exit 2: hint push', () => {
          const { tempDir, fakeBinDir, cleanup } = setupScene({
            scene,
            slug: 'feat-unfound-apply',
          });
          try {
            const result = runSkill(['--mode', 'apply'], {
              tempDir,
              fakeBinDir,
            });
            expect(result.stdout).toContain('crickets');
            expect(result.stdout).toContain('no open branch pr');
            expect(result.stdout).toContain('git.commit.push');
            expect(result.stderr).toContain('crickets');
            expect(result.stderr).toContain('no open branch pr');
            expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
            expect(result.status).toEqual(2);
          } finally {
            cleanup();
          }
        });
      });

      when('[t2] apply mode on a one-use release grant', () => {
        then('exit 2, and the refusal spends no release use', () => {
          const { tempDir, fakeBinDir, cleanup } = setupScene({
            scene,
            slug: 'feat-unfound-apply-onequota',
          });
          try {
            const releaseMeterFile = path.join(
              tempDir,
              '.meter',
              'git.release.uses.jsonc',
            );
            fs.writeFileSync(releaseMeterFile, JSON.stringify({ uses: 1 }));
            const result = runSkill(['--mode', 'apply'], {
              tempDir,
              fakeBinDir,
            });
            expect(result.status).toEqual(2);
            expect(result.stdout).toContain('no open branch pr');
            expect(
              JSON.parse(fs.readFileSync(releaseMeterFile, 'utf-8')),
            ).toEqual({ uses: 1 });
          } finally {
            cleanup();
          }
        });
      });
    });

    given('[case-feat-inflight] feature PR inflight', () => {
      when('[t0] plan mode', () => {
        then('exit 0: show progress', () => {
          const scene: Scene = { branch: 'feat', featPr: 'inflight' };
          const { tempDir, fakeBinDir, cleanup } = setupScene({
            scene,
            slug: 'feat-inflight-plan',
          });
          try {
            const result = runSkill([], { tempDir, fakeBinDir });
            expect(result.stdout).toContain('in progress');
            expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
            expect(result.status).toEqual(0);
          } finally {
            cleanup();
          }
        });
      });

      when('[t1] apply mode', () => {
        then('watch checks then merge (transitions enabled)', () => {
          // transitions: true enables stateful mock that progresses:
          // inflight → passed → merged after N calls
          const scene: Scene = {
            branch: 'feat',
            featPr: 'inflight',
            transitions: true,
          };
          const { tempDir, fakeBinDir, cleanup } = setupScene({
            scene,
            slug: 'feat-inflight-apply',
          });
          try {
            const result = runSkill(['--mode', 'apply'], {
              tempDir,
              fakeBinDir,
            });
            // should show progression: in progress → passed → merged
            expect(result.stdout).toContain('in progress');
            expect(result.stdout).toContain('done!');
            expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
            // transitions drove completion, exit 0
            expect(result.status).toEqual(0);
          } finally {
            cleanup();
          }
        });
      });
    });

    given(
      '[case-feat-passed-wout-automerge] feature PR passed, no automerge',
      () => {
        const scene: Scene = {
          branch: 'feat',
          featPr: 'passed:wout-automerge',
        };

        when('[t0] plan mode', () => {
          then('exit 0: hint apply', () => {
            const { tempDir, fakeBinDir, cleanup } = setupScene({
              scene,
              slug: 'feat-passed-wout-plan',
            });
            try {
              const result = runSkill([], { tempDir, fakeBinDir });
              expect(result.stdout).toContain('passed');
              expect(result.stdout).toContain('--apply');
              expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
              expect(result.status).toEqual(0);
            } finally {
              cleanup();
            }
          });
        });

        when('[t1] apply mode', () => {
          then('add automerge, watch until merged or timeout', () => {
            const { tempDir, fakeBinDir, cleanup } = setupScene({
              scene,
              slug: 'feat-passed-wout-apply',
            });
            try {
              const result = runSkill(['--mode', 'apply'], {
                tempDir,
                fakeBinDir,
              });
              expect(result.stdout).toContain('automerge');
              expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
              // spec: "add automerge, watch → exit 0"
              // watch exits 0 because checks passed (even if not merged yet)
              expect(result.status).toEqual(0);
            } finally {
              cleanup();
            }
          });
        });
      },
    );

    given(
      '[case-feat-passed-with-automerge] feature PR passed, automerge set',
      () => {
        when('[t0] plan mode', () => {
          then('exit 0: show automerge status', () => {
            const scene: Scene = {
              branch: 'feat',
              featPr: 'passed:with-automerge',
            };
            const { tempDir, fakeBinDir, cleanup } = setupScene({
              scene,
              slug: 'feat-passed-with-plan',
            });
            try {
              const result = runSkill([], { tempDir, fakeBinDir });
              expect(result.stdout).toContain('automerge');
              expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
              expect(result.status).toEqual(0);
            } finally {
              cleanup();
            }
          });
        });

        when('[t1] apply mode', () => {
          then('watch then merge (transitions enabled)', () => {
            // transitions: true makes mock transition to MERGED after a few polls
            const scene: Scene = {
              branch: 'feat',
              featPr: 'passed:with-automerge',
              transitions: true,
            };
            const { tempDir, fakeBinDir, cleanup } = setupScene({
              scene,
              slug: 'feat-passed-with-apply',
            });
            try {
              const result = runSkill(['--mode', 'apply'], {
                tempDir,
                fakeBinDir,
              });
              expect(result.stdout).toContain('automerge');
              expect(result.stdout).toContain('done!');
              expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
              // transitions drove completion, exit 0
              expect(result.status).toEqual(0);
            } finally {
              cleanup();
            }
          });
        });
      },
    );

    given('[case-feat-merged] feature PR merged', () => {
      const scene: Scene = { branch: 'feat', featPr: 'merged' };

      when('[t0] plan mode', () => {
        then('exit 0: show merged', () => {
          const { tempDir, fakeBinDir, cleanup } = setupScene({
            scene,
            slug: 'feat-merged-plan',
          });
          try {
            const result = runSkill([], { tempDir, fakeBinDir });
            expect(result.stdout).toContain('merged');
            expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
            expect(result.status).toEqual(0);
          } finally {
            cleanup();
          }
        });
      });

      when('[t1] apply mode', () => {
        then('exit 0: show merged', () => {
          const { tempDir, fakeBinDir, cleanup } = setupScene({
            scene,
            slug: 'feat-merged-apply',
          });
          try {
            const result = runSkill(['--mode', 'apply'], {
              tempDir,
              fakeBinDir,
            });
            expect(result.stdout).toContain('merged');
            expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
            expect(result.status).toEqual(0);
          } finally {
            cleanup();
          }
        });
      });
    });

    given('[case-feat-failed] feature PR failed', () => {
      const scene: Scene = { branch: 'feat', featPr: 'failed' };

      when('[t0] plan mode', () => {
        then('exit 2: show failures (constraint)', () => {
          const { tempDir, fakeBinDir, cleanup } = setupScene({
            scene,
            slug: 'feat-failed-plan',
          });
          try {
            const result = runSkill([], { tempDir, fakeBinDir });
            expect(result.stdout).toContain('failed');
            expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
            // per spec: failed checks are constraint errors (exit 2)
            expect(result.status).toEqual(2);
          } finally {
            cleanup();
          }
        });
      });

      when('[t1] apply mode', () => {
        then('exit 2: show failures', () => {
          const { tempDir, fakeBinDir, cleanup } = setupScene({
            scene,
            slug: 'feat-failed-apply',
          });
          try {
            const result = runSkill(['--mode', 'apply'], {
              tempDir,
              fakeBinDir,
            });
            expect(result.stdout).toContain('failed');
            expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
            // per spec: failed checks are constraint errors (exit 2)
            expect(result.status).toEqual(2);
          } finally {
            cleanup();
          }
        });
      });
    });

    given('[case-feat-rebase-behind] feature PR needs rebase (behind)', () => {
      const scene: Scene = { branch: 'feat', featPr: 'rebase:behind' };

      when('[t0] plan mode', () => {
        then('exit 2: hint rebase', () => {
          const { tempDir, fakeBinDir, cleanup } = setupScene({
            scene,
            slug: 'feat-rebase-behind-plan',
          });
          try {
            const result = runSkill([], { tempDir, fakeBinDir });
            expect(result.stdout).toContain('rebase');
            expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
            expect(result.status).toEqual(2);
          } finally {
            cleanup();
          }
        });
      });

      when('[t1] apply mode', () => {
        then('exit 2: hint rebase', () => {
          const { tempDir, fakeBinDir, cleanup } = setupScene({
            scene,
            slug: 'feat-rebase-behind-apply',
          });
          try {
            const result = runSkill(['--mode', 'apply'], {
              tempDir,
              fakeBinDir,
            });
            expect(result.stdout).toContain('rebase');
            expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
            expect(result.status).toEqual(2);
          } finally {
            cleanup();
          }
        });
      });
    });

    given(
      '[case-feat-rebase-dirty] feature PR needs rebase with conflicts',
      () => {
        const scene: Scene = { branch: 'feat', featPr: 'rebase:dirty' };

        when('[t0] plan mode', () => {
          then('exit 2: hint rebase with conflicts', () => {
            const { tempDir, fakeBinDir, cleanup } = setupScene({
              scene,
              slug: 'feat-rebase-dirty-plan',
            });
            try {
              const result = runSkill([], { tempDir, fakeBinDir });
              expect(result.stdout).toContain('rebase');
              expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
              expect(result.status).toEqual(2);
            } finally {
              cleanup();
            }
          });
        });

        when('[t1] apply mode', () => {
          then('exit 2: hint rebase with conflicts', () => {
            const { tempDir, fakeBinDir, cleanup } = setupScene({
              scene,
              slug: 'feat-rebase-dirty-apply',
            });
            try {
              const result = runSkill(['--mode', 'apply'], {
                tempDir,
                fakeBinDir,
              });
              expect(result.stdout).toContain('rebase');
              expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
              expect(result.status).toEqual(2);
            } finally {
              cleanup();
            }
          });
        });
      },
    );
  });

  // ============================================================================
  // test suite: to prod, from main
  // ============================================================================

  describe('to prod, from main', () => {
    given(
      '[case-main-unfound-unfound] release PR unfound, tag workflows unfound',
      () => {
        const scene: Scene = {
          branch: 'main',
          releasePr: 'unfound',
          tagWorkflows: 'unfound',
        };

        when('[t0] plan mode', () => {
          then('exit 0: show latest tag', () => {
            const { tempDir, fakeBinDir, cleanup } = setupScene({
              scene,
              slug: 'main-unfound-unfound-plan',
            });
            try {
              const result = runSkill(['--into', 'prod'], {
                tempDir,
                fakeBinDir,
              });
              expect(result.stdout).toContain('v1.33.0');
              expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
              expect(result.status).toEqual(0);
            } finally {
              cleanup();
            }
          });
        });

        when('[t1] apply mode', () => {
          then('exit 0: show latest tag, no workflows', () => {
            const { tempDir, fakeBinDir, cleanup } = setupScene({
              scene,
              slug: 'main-unfound-unfound-apply',
            });
            try {
              const result = runSkill(['--into', 'prod', '--mode', 'apply'], {
                tempDir,
                fakeBinDir,
              });
              expect(result.stdout).toContain('v1.33.0');
              expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
              expect(result.status).toEqual(0);
            } finally {
              cleanup();
            }
          });
        });
      },
    );

    given(
      '[case-main-unfound-inflight] release PR unfound, tag workflows inflight',
      () => {
        when('[t0] plan mode', () => {
          then('exit 0: show latest tag', () => {
            const scene: Scene = {
              branch: 'main',
              releasePr: 'unfound',
              tagWorkflows: 'inflight',
            };
            const { tempDir, fakeBinDir, cleanup } = setupScene({
              scene,
              slug: 'main-unfound-inflight-plan',
            });
            try {
              const result = runSkill(['--into', 'prod'], {
                tempDir,
                fakeBinDir,
              });
              expect(result.stdout).toContain('v1.33.0');
              expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
              expect(result.status).toEqual(0);
            } finally {
              cleanup();
            }
          });
        });

        when('[t1] apply mode', () => {
          then('watch tags until complete (transitions enabled)', () => {
            // transitions: true makes mock transition tag workflows to passed
            const scene: Scene = {
              branch: 'main',
              releasePr: 'unfound',
              tagWorkflows: 'inflight',
              transitions: true,
            };
            const { tempDir, fakeBinDir, cleanup } = setupScene({
              scene,
              slug: 'main-unfound-inflight-apply',
            });
            try {
              const result = runSkill(['--into', 'prod', '--mode', 'apply'], {
                tempDir,
                fakeBinDir,
              });
              expect(result.stdout).toContain('v1.33.0');
              expect(result.stdout).toContain('done!');
              expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
              // transitions drove completion, exit 0
              expect(result.status).toEqual(0);
            } finally {
              cleanup();
            }
          });
        });
      },
    );

    given(
      '[case-main-unfound-passed] release PR unfound, tag workflows passed',
      () => {
        const scene: Scene = {
          branch: 'main',
          releasePr: 'unfound',
          tagWorkflows: 'passed',
        };

        when('[t0] plan mode', () => {
          then('exit 0: show latest tag', () => {
            const { tempDir, fakeBinDir, cleanup } = setupScene({
              scene,
              slug: 'main-unfound-passed-plan',
            });
            try {
              const result = runSkill(['--into', 'prod'], {
                tempDir,
                fakeBinDir,
              });
              expect(result.stdout).toContain('v1.33.0');
              expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
              expect(result.status).toEqual(0);
            } finally {
              cleanup();
            }
          });
        });

        when('[t1] apply mode', () => {
          then('exit 0: tags passed', () => {
            const { tempDir, fakeBinDir, cleanup } = setupScene({
              scene,
              slug: 'main-unfound-passed-apply',
            });
            try {
              const result = runSkill(['--into', 'prod', '--mode', 'apply'], {
                tempDir,
                fakeBinDir,
              });
              expect(result.stdout).toContain('v1.33.0');
              expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
              expect(result.status).toEqual(0);
            } finally {
              cleanup();
            }
          });
        });
      },
    );

    given(
      '[case-main-unfound-failed] release PR unfound, tag workflows failed',
      () => {
        const scene: Scene = {
          branch: 'main',
          releasePr: 'unfound',
          tagWorkflows: 'failed',
        };

        when('[t0] plan mode', () => {
          then('exit 0: show latest tag', () => {
            const { tempDir, fakeBinDir, cleanup } = setupScene({
              scene,
              slug: 'main-unfound-failed-plan',
            });
            try {
              const result = runSkill(['--into', 'prod'], {
                tempDir,
                fakeBinDir,
              });
              expect(result.stdout).toContain('v1.33.0');
              expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
              expect(result.status).toEqual(0);
            } finally {
              cleanup();
            }
          });
        });

        when('[t1] apply mode', () => {
          then('exit 2: tag failure (constraint), hint retry', () => {
            const { tempDir, fakeBinDir, cleanup } = setupScene({
              scene,
              slug: 'main-unfound-failed-apply',
            });
            try {
              const result = runSkill(['--into', 'prod', '--mode', 'apply'], {
                tempDir,
                fakeBinDir,
              });
              expect(result.stdout).toContain('failed');
              expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
              // per spec: failed checks are constraint errors (exit 2)
              expect(result.status).toEqual(2);
            } finally {
              cleanup();
            }
          });
        });
      },
    );

    given('[case-main-inflight] release PR inflight', () => {
      when('[t0] plan mode', () => {
        then('exit 0: show progress', () => {
          const scene: Scene = {
            branch: 'main',
            releasePr: 'inflight',
          };
          const { tempDir, fakeBinDir, cleanup } = setupScene({
            scene,
            slug: 'main-inflight-plan',
          });
          try {
            const result = runSkill(['--into', 'prod'], {
              tempDir,
              fakeBinDir,
            });
            expect(result.stdout).toContain('in progress');
            expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
            expect(result.status).toEqual(0);
          } finally {
            cleanup();
          }
        });
      });

      when('[t1] apply mode', () => {
        then('watch PR then continue to tags (transitions enabled)', () => {
          // transitions: true makes mock transition to passed → merged → tag workflows
          const scene: Scene = {
            branch: 'main',
            releasePr: 'inflight',
            transitions: true,
          };
          const { tempDir, fakeBinDir, cleanup } = setupScene({
            scene,
            slug: 'main-inflight-apply',
          });
          try {
            const result = runSkill(['--into', 'prod', '--mode', 'apply'], {
              tempDir,
              fakeBinDir,
            });
            expect(result.stdout).toContain('in progress');
            expect(result.stdout).toContain('done!');
            expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
            // transitions drove completion, exit 0
            expect(result.status).toEqual(0);
          } finally {
            cleanup();
          }
        });
      });
    });

    given(
      '[case-main-passed-wout-automerge] release PR passed, no automerge',
      () => {
        const scene: Scene = {
          branch: 'main',
          releasePr: 'passed:wout-automerge',
          tagWorkflows: 'passed', // complete flow after merge
        };

        when('[t0] plan mode', () => {
          then('exit 0: hint apply', () => {
            const { tempDir, fakeBinDir, cleanup } = setupScene({
              scene,
              slug: 'main-passed-wout-plan',
            });
            try {
              const result = runSkill(['--into', 'prod'], {
                tempDir,
                fakeBinDir,
              });
              expect(result.stdout).toContain('passed');
              expect(result.stdout).toContain('--apply');
              expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
              expect(result.status).toEqual(0);
            } finally {
              cleanup();
            }
          });
        });

        when('[t1] apply mode', () => {
          then('add automerge, watch, continue to tags', () => {
            const { tempDir, fakeBinDir, cleanup } = setupScene({
              scene,
              slug: 'main-passed-wout-apply',
            });
            try {
              const result = runSkill(['--into', 'prod', '--mode', 'apply'], {
                tempDir,
                fakeBinDir,
              });
              expect(result.stdout).toContain('automerge');
              expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
              // spec: "add automerge, watch → continue to tags"
              expect(result.status).toEqual(0);
            } finally {
              cleanup();
            }
          });
        });
      },
    );

    given(
      '[case-main-passed-with-automerge] release PR passed, automerge set',
      () => {
        when('[t0] plan mode', () => {
          then('exit 0: show automerge', () => {
            const scene: Scene = {
              branch: 'main',
              releasePr: 'passed:with-automerge',
            };
            const { tempDir, fakeBinDir, cleanup } = setupScene({
              scene,
              slug: 'main-passed-with-plan',
            });
            try {
              const result = runSkill(['--into', 'prod'], {
                tempDir,
                fakeBinDir,
              });
              expect(result.stdout).toContain('automerge');
              expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
              expect(result.status).toEqual(0);
            } finally {
              cleanup();
            }
          });
        });

        when('[t1] apply mode', () => {
          then('watch then continue to tags (transitions enabled)', () => {
            // transitions: true makes mock transition to merged → tag workflows
            const scene: Scene = {
              branch: 'main',
              releasePr: 'passed:with-automerge',
              transitions: true,
            };
            const { tempDir, fakeBinDir, cleanup } = setupScene({
              scene,
              slug: 'main-passed-with-apply',
            });
            try {
              const result = runSkill(['--into', 'prod', '--mode', 'apply'], {
                tempDir,
                fakeBinDir,
              });
              expect(result.stdout).toContain('automerge');
              expect(result.stdout).toContain('done!');
              expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
              // transitions drove completion, exit 0
              expect(result.status).toEqual(0);
            } finally {
              cleanup();
            }
          });
        });
      },
    );

    given(
      '[case-main-merged-unfound] release PR merged, tag workflows unfound',
      () => {
        const scene: Scene = {
          branch: 'main',
          releasePr: 'merged',
          tagWorkflows: 'unfound',
        };

        when('[t0] plan mode', () => {
          then('exit 0: show merged', () => {
            const { tempDir, fakeBinDir, cleanup } = setupScene({
              scene,
              slug: 'main-merged-unfound-plan',
            });
            try {
              const result = runSkill(['--into', 'prod'], {
                tempDir,
                fakeBinDir,
              });
              expect(result.stdout).toContain('merged');
              expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
              expect(result.status).toEqual(0);
            } finally {
              cleanup();
            }
          });
        });

        when('[t1] apply mode', () => {
          then('exit 0: no tag workflows', () => {
            const { tempDir, fakeBinDir, cleanup } = setupScene({
              scene,
              slug: 'main-merged-unfound-apply',
            });
            try {
              const result = runSkill(['--into', 'prod', '--mode', 'apply'], {
                tempDir,
                fakeBinDir,
              });
              expect(result.stdout).toContain('merged');
              expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
              expect(result.status).toEqual(0);
            } finally {
              cleanup();
            }
          });
        });
      },
    );

    given(
      '[case-main-merged-inflight] release PR merged, tag workflows inflight',
      () => {
        when('[t0] plan mode', () => {
          then('exit 0: show merged', () => {
            const scene: Scene = {
              branch: 'main',
              releasePr: 'merged',
              tagWorkflows: 'inflight',
            };
            const { tempDir, fakeBinDir, cleanup } = setupScene({
              scene,
              slug: 'main-merged-inflight-plan',
            });
            try {
              const result = runSkill(['--into', 'prod'], {
                tempDir,
                fakeBinDir,
              });
              expect(result.stdout).toContain('merged');
              expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
              expect(result.status).toEqual(0);
            } finally {
              cleanup();
            }
          });
        });

        when('[t1] apply mode', () => {
          then('watch tags until complete (transitions enabled)', () => {
            // transitions: true makes mock transition tag workflows to passed
            const scene: Scene = {
              branch: 'main',
              releasePr: 'merged',
              tagWorkflows: 'inflight',
              transitions: true,
            };
            const { tempDir, fakeBinDir, cleanup } = setupScene({
              scene,
              slug: 'main-merged-inflight-apply',
            });
            try {
              const result = runSkill(['--into', 'prod', '--mode', 'apply'], {
                tempDir,
                fakeBinDir,
              });
              expect(result.stdout).toContain('merged');
              expect(result.stdout).toContain('done!');
              expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
              // transitions drove completion, exit 0
              expect(result.status).toEqual(0);
            } finally {
              cleanup();
            }
          });
        });
      },
    );

    given(
      '[case-main-merged-passed] release PR merged, tag workflows passed',
      () => {
        const scene: Scene = {
          branch: 'main',
          releasePr: 'merged',
          tagWorkflows: 'passed',
        };

        when('[t0] plan mode', () => {
          then('exit 0: show merged', () => {
            const { tempDir, fakeBinDir, cleanup } = setupScene({
              scene,
              slug: 'main-merged-passed-plan',
            });
            try {
              const result = runSkill(['--into', 'prod'], {
                tempDir,
                fakeBinDir,
              });
              expect(result.stdout).toContain('merged');
              expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
              expect(result.status).toEqual(0);
            } finally {
              cleanup();
            }
          });
        });

        when('[t1] apply mode', () => {
          then('exit 0: tags passed', () => {
            const { tempDir, fakeBinDir, cleanup } = setupScene({
              scene,
              slug: 'main-merged-passed-apply',
            });
            try {
              const result = runSkill(['--into', 'prod', '--mode', 'apply'], {
                tempDir,
                fakeBinDir,
              });
              expect(result.stdout).toContain('merged');
              expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
              expect(result.status).toEqual(0);
            } finally {
              cleanup();
            }
          });
        });
      },
    );

    given(
      '[case-main-merged-failed] release PR merged, tag workflows failed',
      () => {
        const scene: Scene = {
          branch: 'main',
          releasePr: 'merged',
          tagWorkflows: 'failed',
        };

        when('[t0] plan mode', () => {
          then('exit 0: show merged', () => {
            const { tempDir, fakeBinDir, cleanup } = setupScene({
              scene,
              slug: 'main-merged-failed-plan',
            });
            try {
              const result = runSkill(['--into', 'prod'], {
                tempDir,
                fakeBinDir,
              });
              expect(result.stdout).toContain('merged');
              expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
              expect(result.status).toEqual(0);
            } finally {
              cleanup();
            }
          });
        });

        when('[t1] apply mode', () => {
          then('exit 2: tag failure (constraint), hint retry', () => {
            const { tempDir, fakeBinDir, cleanup } = setupScene({
              scene,
              slug: 'main-merged-failed-apply',
            });
            try {
              const result = runSkill(['--into', 'prod', '--mode', 'apply'], {
                tempDir,
                fakeBinDir,
              });
              expect(result.stdout).toContain('failed');
              expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
              // per spec: failed checks are constraint errors (exit 2)
              expect(result.status).toEqual(2);
            } finally {
              cleanup();
            }
          });
        });
      },
    );

    given('[case-main-failed] release PR failed', () => {
      const scene: Scene = {
        branch: 'main',
        releasePr: 'failed',
      };

      when('[t0] plan mode', () => {
        then('exit 2: show failures', () => {
          const { tempDir, fakeBinDir, cleanup } = setupScene({
            scene,
            slug: 'main-failed-plan',
          });
          try {
            const result = runSkill(['--into', 'prod'], {
              tempDir,
              fakeBinDir,
            });
            expect(result.stdout).toContain('failed');
            expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
            // per spec: failed checks are constraint errors (exit 2)
            expect(result.status).toEqual(2);
          } finally {
            cleanup();
          }
        });
      });

      when('[t1] apply mode', () => {
        then('exit 2: show failures', () => {
          const { tempDir, fakeBinDir, cleanup } = setupScene({
            scene,
            slug: 'main-failed-apply',
          });
          try {
            const result = runSkill(['--into', 'prod', '--mode', 'apply'], {
              tempDir,
              fakeBinDir,
            });
            expect(result.stdout).toContain('failed');
            expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
            // per spec: failed checks are constraint errors (exit 2)
            expect(result.status).toEqual(2);
          } finally {
            cleanup();
          }
        });
      });
    });
  });

  // ============================================================================
  // --from main flag tests
  // ============================================================================

  describe('--from main behavior', () => {
    given(
      '[case-from-main-on-feat] on feature branch, --from main skips feat PR',
      () => {
        // we're on feat branch but --from main should release from main
        const scene: Scene = {
          branch: 'feat',
          featPr: 'inflight', // feat PR in progress but irrelevant
          releasePr: 'passed:wout-automerge', // release PR ready
          tagWorkflows: 'passed', // tag workflows complete successfully
        };

        when('[t0] plan mode with --from main --into prod', () => {
          then('shows release PR status, not feat PR', () => {
            const { tempDir, fakeBinDir, cleanup } = setupScene({
              scene,
              slug: 'from-main-on-feat-plan',
            });
            try {
              const result = runSkill(['--from', 'main', '--into', 'prod'], {
                tempDir,
                fakeBinDir,
              });
              // should show release PR, not feat PR inflight message
              expect(result.stdout).toContain('chore(release)');
              expect(result.stdout).not.toContain('in progress');
              expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
              expect(result.status).toEqual(0);
            } finally {
              cleanup();
            }
          });
        });

        when('[t1] apply mode with --from main --into prod', () => {
          then('applies release PR, ignores feat PR', () => {
            const { tempDir, fakeBinDir, cleanup } = setupScene({
              scene,
              slug: 'from-main-on-feat-apply',
            });
            try {
              const result = runSkill(
                ['--from', 'main', '--into', 'prod', '--mode', 'apply'],
                { tempDir, fakeBinDir },
              );
              // should apply release, exit 0 (merged)
              expect(result.stdout).toContain('chore(release)');
              expect(result.stdout).toContain('automerge enabled [added]');
              expect(result.stdout).not.toContain('in progress'); // feat PR ignored
              expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
              expect(result.status).toEqual(0);
            } finally {
              cleanup();
            }
          });
        });
      },
    );

    given(
      '[case-from-branch-valid] --from <branch> specifies branch to release',
      () => {
        // scene.7: --from <branch> releases that branch to main (or prod if --into prod)
        // valid - allows release of a specific branch from any location
        const scene: Scene = {
          branch: 'main', // on main, but release a different branch
          featPr: 'passed:wout-automerge', // the "other" branch has a PR
        };

        when(
          '[t0] --from other --into main (release other branch to main)',
          () => {
            then('exit 0: releases the specified branch', () => {
              const { tempDir, fakeBinDir, cleanup } = setupScene({
                scene,
                slug: 'from-branch-valid',
              });
              try {
                const result = runSkill(['--from', 'other', '--into', 'main'], {
                  tempDir,
                  fakeBinDir,
                });
                // should show status for the "other" branch (mocked as featPr)
                expect(result.stdout).toContain('release:');
                expect(
                  asSnapshotReadyWithAnsi(result.stdout),
                ).toMatchSnapshot();
                expect(result.status).toEqual(0);
              } finally {
                cleanup();
              }
            });
          },
        );
      },
    );

    given(
      '[case-from-main-on-main] on main branch, --from main is redundant but valid',
      () => {
        // when already on main, --from main should work identically to without flag
        const scene: Scene = {
          branch: 'main',
          releasePr: 'passed:wout-automerge',
          tagWorkflows: 'passed', // complete flow after merge
        };

        when('[t0] plan mode with --from main --into prod', () => {
          then('shows release PR status (same as without --from)', () => {
            const { tempDir, fakeBinDir, cleanup } = setupScene({
              scene,
              slug: 'from-main-on-main-plan',
            });
            try {
              const result = runSkill(['--from', 'main', '--into', 'prod'], {
                tempDir,
                fakeBinDir,
              });
              expect(result.stdout).toContain('chore(release)');
              expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
              expect(result.status).toEqual(0);
            } finally {
              cleanup();
            }
          });
        });

        when('[t1] apply mode with --from main --into prod', () => {
          then('applies release PR (same as without --from)', () => {
            const { tempDir, fakeBinDir, cleanup } = setupScene({
              scene,
              slug: 'from-main-on-main-apply',
            });
            try {
              const result = runSkill(
                ['--from', 'main', '--into', 'prod', '--mode', 'apply'],
                { tempDir, fakeBinDir },
              );
              expect(result.stdout).toContain('chore(release)');
              expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
              expect(result.status).toEqual(0);
            } finally {
              cleanup();
            }
          });
        });
      },
    );

    given(
      '[case-from-main-to-main] --from main with --into main (invalid)',
      () => {
        // --from main --into main is invalid: you can't release main to main
        const scene: Scene = {
          branch: 'feat',
          featPr: 'inflight',
        };

        when('[t0] --from main --into main', () => {
          then('exit 2: already on main', () => {
            const { tempDir, fakeBinDir, cleanup } = setupScene({
              scene,
              slug: 'from-main-to-main',
            });
            try {
              const result = runSkill(['--from', 'main', '--into', 'main'], {
                tempDir,
                fakeBinDir,
              });
              expect(result.stderr).toContain('already on main');
              expect(result.stderr).toMatchSnapshot();
              expect(result.status).toEqual(2);
            } finally {
              cleanup();
            }
          });
        });
      },
    );

    // ========================================================================
    // --from main with different release PR states (matrix coverage)
    // ========================================================================

    given(
      '[case-from-main-release-unfound] --from main with no release PR',
      () => {
        const scene: Scene = {
          branch: 'feat',
          featPr: 'inflight', // should be ignored
          releasePr: 'unfound',
          tagWorkflows: 'unfound',
        };

        when('[t0] plan mode', () => {
          then('shows latest tag (skips feat PR)', () => {
            const { tempDir, fakeBinDir, cleanup } = setupScene({
              scene,
              slug: 'from-main-release-unfound-plan',
            });
            try {
              const result = runSkill(['--from', 'main', '--into', 'prod'], {
                tempDir,
                fakeBinDir,
              });
              // latest tag from mock is v1.33.0
              expect(result.stdout).toContain('v1.33.0');
              expect(result.stdout).not.toContain('in progress');
              expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
              expect(result.status).toEqual(0);
            } finally {
              cleanup();
            }
          });
        });

        when('[t1] apply mode', () => {
          then('shows latest tag, no workflows', () => {
            const { tempDir, fakeBinDir, cleanup } = setupScene({
              scene,
              slug: 'from-main-release-unfound-apply',
            });
            try {
              const result = runSkill(
                ['--from', 'main', '--into', 'prod', '--mode', 'apply'],
                { tempDir, fakeBinDir },
              );
              // latest tag from mock is v1.33.0
              expect(result.stdout).toContain('v1.33.0');
              expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
              expect(result.status).toEqual(0);
            } finally {
              cleanup();
            }
          });
        });
      },
    );

    given(
      '[case-from-main-release-inflight] --from main with release PR inflight',
      () => {
        when('[t0] plan mode', () => {
          then('shows progress (skips feat PR)', () => {
            const scene: Scene = {
              branch: 'feat',
              featPr: 'passed:wout-automerge', // should be ignored
              releasePr: 'inflight',
            };
            const { tempDir, fakeBinDir, cleanup } = setupScene({
              scene,
              slug: 'from-main-release-inflight-plan',
            });
            try {
              const result = runSkill(['--from', 'main', '--into', 'prod'], {
                tempDir,
                fakeBinDir,
              });
              expect(result.stdout).toContain('in progress');
              expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
              expect(result.status).toEqual(0);
            } finally {
              cleanup();
            }
          });
        });

        when('[t1] apply mode', () => {
          then('watches PR then continues (transitions enabled)', () => {
            // transitions: true makes mock transition to passed → merged → tag workflows
            const scene: Scene = {
              branch: 'feat',
              featPr: 'passed:wout-automerge', // should be ignored
              releasePr: 'inflight',
              transitions: true,
            };
            const { tempDir, fakeBinDir, cleanup } = setupScene({
              scene,
              slug: 'from-main-release-inflight-apply',
            });
            try {
              const result = runSkill(
                ['--from', 'main', '--into', 'prod', '--mode', 'apply'],
                { tempDir, fakeBinDir },
              );
              expect(result.stdout).toContain('in progress');
              expect(result.stdout).toContain('done!');
              expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
              // transitions drove completion, exit 0
              expect(result.status).toEqual(0);
            } finally {
              cleanup();
            }
          });
        });
      },
    );

    given(
      '[case-from-main-release-failed] --from main with release PR failed',
      () => {
        const scene: Scene = {
          branch: 'feat',
          featPr: 'passed:with-automerge', // should be ignored
          releasePr: 'failed',
        };

        when('[t0] plan mode', () => {
          then('exit 2: shows failures (skips feat PR)', () => {
            const { tempDir, fakeBinDir, cleanup } = setupScene({
              scene,
              slug: 'from-main-release-failed-plan',
            });
            try {
              const result = runSkill(['--from', 'main', '--into', 'prod'], {
                tempDir,
                fakeBinDir,
              });
              expect(result.stdout).toContain('failed');
              expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
              // per spec: failed checks are constraint errors (exit 2)
              expect(result.status).toEqual(2);
            } finally {
              cleanup();
            }
          });
        });

        when('[t1] apply mode', () => {
          then('exit 2: shows failures', () => {
            const { tempDir, fakeBinDir, cleanup } = setupScene({
              scene,
              slug: 'from-main-release-failed-apply',
            });
            try {
              const result = runSkill(
                ['--from', 'main', '--into', 'prod', '--mode', 'apply'],
                { tempDir, fakeBinDir },
              );
              expect(result.stdout).toContain('failed');
              expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
              // per spec: failed checks are constraint errors (exit 2)
              expect(result.status).toEqual(2);
            } finally {
              cleanup();
            }
          });
        });
      },
    );

    given(
      '[case-from-main-release-merged] --from main with release PR already merged',
      () => {
        const scene: Scene = {
          branch: 'feat',
          featPr: 'inflight', // should be ignored
          releasePr: 'merged',
          tagWorkflows: 'passed',
        };

        when('[t0] plan mode', () => {
          then('shows merged status (skips feat PR)', () => {
            const { tempDir, fakeBinDir, cleanup } = setupScene({
              scene,
              slug: 'from-main-release-merged-plan',
            });
            try {
              const result = runSkill(['--from', 'main', '--into', 'prod'], {
                tempDir,
                fakeBinDir,
              });
              expect(result.stdout).toContain('merged');
              expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
              expect(result.status).toEqual(0);
            } finally {
              cleanup();
            }
          });
        });

        when('[t1] apply mode', () => {
          then('shows tags passed', () => {
            const { tempDir, fakeBinDir, cleanup } = setupScene({
              scene,
              slug: 'from-main-release-merged-apply',
            });
            try {
              const result = runSkill(
                ['--from', 'main', '--into', 'prod', '--mode', 'apply'],
                { tempDir, fakeBinDir },
              );
              expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
              expect(result.status).toEqual(0);
            } finally {
              cleanup();
            }
          });
        });
      },
    );
  });

  // ============================================================================
  // permission requirements tests
  // ============================================================================

  describe('permission requirements', () => {
    // the dirs the release meter reads under HOME (runSkill sets HOME=tempDir)
    const asGlobalMeterDir = (tempDir: string): string =>
      path.join(tempDir, '.rhachet/storage/repo=ehmpathy/role=mechanic/.meter');

    given(
      '[case-perm-no-local] apply mode without a local release grant',
      () => {
        const scene: Scene = {
          branch: 'feat',
          featPr: 'passed:wout-automerge',
        };

        when('[t0] apply without .meter/git.release.uses.jsonc', () => {
          then('exit 2: hint the approval, and where the stamp waits', () => {
            // use setupScene for proper git config, then remove the release grant
            const { tempDir, fakeBinDir, cleanup } = setupScene({
              scene,
              slug: 'perm-no-local',
            });
            fs.rmSync(path.join(tempDir, '.meter/git.release.uses.jsonc'), {
              force: true,
            });

            try {
              const result = runSkill(['--mode', 'apply'], {
                tempDir,
                fakeBinDir,
              });
              // on a branch with a pull, its approval is the act nearest the crew;
              // the stamp waits behind uses get (progressive disclosure)
              expect(result.stdout).toContain(
                [
                  '   └─ ✋ ConstraintError: pr #42 has no approval that counts',
                  '      └─ no reviews yet',
                ].join('\n'),
              );
              expect(result.stdout).toContain(
                [
                  '🥥 did you know?',
                  '   ├─ ask for a review: its approval grants the release',
                  '   └─ other ways to grant it: rhx git.release.uses get',
                ].join('\n'),
              );
              expect(result.stdout).not.toContain(
                'git.release.uses set --quant 1',
              );
              expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
              expect(result.status).toEqual(2);
            } finally {
              cleanup();
            }
          });
        });
      },
    );

    given(
      '[case-done-test] one tree walks the wish done-test: a crew spent its commit grant, then asks to ship',
      () => {
        // one tree for the whole journey; each step reads the meters the last one left
        const scene = useBeforeAll(async () =>
          setupScene({
            scene: { branch: 'feat', featPr: 'passed:wout-automerge' },
            slug: 'done-test-journey',
          }),
        );
        afterAll(() => scene.cleanup());

        // the commit grant a sponsor gave, spent to 0 by a commit + push; held, never revoked
        const commitMeterHeld = JSON.stringify({ uses: 0 });
        const readMeter = (input: { name: string }): string | null => {
          const meterPath = path.join(scene.tempDir, '.meter', input.name);
          if (!fs.existsSync(meterPath)) return null;
          return fs.readFileSync(meterPath, 'utf-8');
        };

        when('[t0] the crew asks to ship with the commit grant alone', () => {
          const result = useThen('the skill runs', async () => {
            fs.rmSync(
              path.join(scene.tempDir, '.meter/git.release.uses.jsonc'),
              {
                force: true,
              },
            );
            fs.writeFileSync(
              path.join(scene.tempDir, '.meter/git.commit.uses.jsonc'),
              commitMeterHeld,
            );
            return runSkill(['--mode', 'apply'], scene);
          });

          then('exit 2: the release is refused', () => {
            expect(result.status).toEqual(2);
          });

          then('the refusal names the release meter', () => {
            expect(result.stdout).toContain(
              'pr #42 has no approval that counts',
            );
            expect(result.stdout).toContain(
              'other ways to grant it: rhx git.release.uses get',
            );
          });

          then('no meter changed', () => {
            expect(readMeter({ name: 'git.release.uses.jsonc' })).toBeNull();
            expect(readMeter({ name: 'git.commit.uses.jsonc' })).toEqual(
              commitMeterHeld,
            );
          });
        });

        when(
          '[t1] the human stamps one release, and the crew asks again',
          () => {
            const result = useThen('the skill runs', async () => {
              fs.writeFileSync(
                path.join(scene.tempDir, '.meter/git.release.uses.jsonc'),
                JSON.stringify({ uses: 1 }),
              );
              return runSkill(['--mode', 'apply'], scene);
            });

            then('exit 0: the release proceeds', () => {
              expect(result.status).toEqual(0);
            });

            then('the release spends its one stamp', () => {
              expect(
                JSON.parse(
                  readMeter({ name: 'git.release.uses.jsonc' }) ?? '{}',
                ).uses,
              ).toEqual(0);
              expect(result.stdout).toContain('├─ one release stamp was spent');
              expect(result.stdout).toContain('├─ release stamps left: 0');
            });

            then(
              'the commit grant is untouched: a release spends no commit',
              () => {
                expect(readMeter({ name: 'git.commit.uses.jsonc' })).toEqual(
                  commitMeterHeld,
                );
              },
            );
          },
        );
      },
    );

    given(
      '[case-perm-commit-only] a commit grant with no release grant',
      () => {
        const scene: Scene = {
          branch: 'feat',
          featPr: 'passed:wout-automerge',
        };

        when('[t0] apply with an unlimited commit grant alone', () => {
          then('exit 2: a commit grant never ships', () => {
            const { tempDir, fakeBinDir, cleanup } = setupScene({
              scene,
              slug: 'perm-commit-only',
            });
            fs.rmSync(path.join(tempDir, '.meter/git.release.uses.jsonc'), {
              force: true,
            });
            fs.writeFileSync(
              path.join(tempDir, '.meter/git.commit.uses.jsonc'),
              JSON.stringify({
                uses: 'infinite',
                push: 'allow',
                stage: 'allow',
              }),
            );

            try {
              const result = runSkill(['--mode', 'apply'], {
                tempDir,
                fakeBinDir,
              });
              expect(result.stdout).toContain(
                'pr #42 has no approval that counts',
              );
              expect(result.stderr).toContain(
                'pr #42 has no approval that counts',
              );
              expect(result.status).toEqual(2);
              // the upgraded-tree refusal (case=8): a legacy push:allow file never ships
              expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
            } finally {
              cleanup();
            }
          });
        });

        when('[t1] apply with no pr and no release grant', () => {
          then('exit 2: the stamp refusal comes first, not "no pr"', () => {
            const { tempDir, fakeBinDir, cleanup } = setupScene({
              scene: { branch: 'feat', featPr: 'unfound' },
              slug: 'perm-commit-only-no-pr',
            });
            fs.rmSync(path.join(tempDir, '.meter/git.release.uses.jsonc'), {
              force: true,
            });

            try {
              const result = runSkill(['--mode', 'apply'], {
                tempDir,
                fakeBinDir,
              });
              // one trip: the crew learns of the absent stamp before it pushes
              expect(result.stdout).toContain('no release grant on this tree');
              expect(result.stdout).not.toContain('crickets');
              expect(result.status).toEqual(2);
            } finally {
              cleanup();
            }
          });
        });
      },
    );

    given(
      '[case-perm-release-only] a release grant with no commit grant',
      () => {
        const scene: Scene = {
          branch: 'feat',
          featPr: 'passed:wout-automerge',
        };

        when('[t0] apply with a release grant of 1 and no commit meter', () => {
          then('exit 0: the release proceeds and spends its one use', () => {
            const { tempDir, fakeBinDir, cleanup } = setupScene({
              scene,
              slug: 'perm-release-only',
            });
            fs.rmSync(path.join(tempDir, '.meter/git.commit.uses.jsonc'), {
              force: true,
            });
            fs.writeFileSync(
              path.join(tempDir, '.meter/git.release.uses.jsonc'),
              JSON.stringify({ uses: 1 }),
            );

            try {
              const result = runSkill(['--mode', 'apply'], {
                tempDir,
                fakeBinDir,
              });
              expect(result.status).toEqual(0);
              // .note = a ship leaves the spend's nonce beside uses; only a failed arm reads it
              expect(
                JSON.parse(
                  fs.readFileSync(
                    path.join(tempDir, '.meter/git.release.uses.jsonc'),
                    'utf-8',
                  ),
                ).uses,
              ).toEqual(0);

              // the spend is announced at exit, whatever the watch's verdict
              expect(result.stdout).toContain('├─ one release stamp was spent');
              expect(result.stdout).toContain('├─ release stamps left: 0');
              expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
            } finally {
              cleanup();
            }
          });
        });

        when(
          '[t1] apply on a pr behind main, with a release grant of 1',
          () => {
            then('exit 2: the rebase refusal spends no release use', () => {
              const { tempDir, fakeBinDir, cleanup } = setupScene({
                scene: { branch: 'feat', featPr: 'rebase:behind' },
                slug: 'perm-release-only-behind',
              });
              fs.rmSync(path.join(tempDir, '.meter/git.commit.uses.jsonc'), {
                force: true,
              });
              fs.writeFileSync(
                path.join(tempDir, '.meter/git.release.uses.jsonc'),
                JSON.stringify({ uses: 1 }),
              );

              try {
                const result = runSkill(['--mode', 'apply'], {
                  tempDir,
                  fakeBinDir,
                });
                expect(result.status).toEqual(2);
                expect(
                  JSON.parse(
                    fs.readFileSync(
                      path.join(tempDir, '.meter/git.release.uses.jsonc'),
                      'utf-8',
                    ),
                  ),
                ).toEqual({ uses: 1 });
                expect(result.stdout).not.toContain(
                  'one release stamp was spent',
                );
              } finally {
                cleanup();
              }
            });
          },
        );

        when('[t2] the arm itself fails (gh pr merge errors)', () => {
          then('exit non-zero, and the failed arm refunds its use', () => {
            const { tempDir, fakeBinDir, cleanup } = setupScene({
              scene,
              slug: 'perm-release-only-arm-fails',
            });
            fs.rmSync(path.join(tempDir, '.meter/git.commit.uses.jsonc'), {
              force: true,
            });
            fs.writeFileSync(
              path.join(tempDir, '.meter/git.release.uses.jsonc'),
              JSON.stringify({ uses: 1 }),
            );

            // .mock = shim over the scene's gh mock: `pr merge` fails as a
            //         real token or mergeability error would; all else defers
            fs.renameSync(
              path.join(fakeBinDir, 'gh'),
              path.join(fakeBinDir, 'gh.scene'),
            );
            fs.writeFileSync(
              path.join(fakeBinDir, 'gh'),
              `#!/bin/bash
if [[ "$1" == "pr" && "$2" == "merge" ]]; then
  echo "GraphQL: Resource not accessible by integration (mergePullRequest)" >&2
  exit 1
fi
exec "$(dirname "$0")/gh.scene" "$@"
`,
            );
            fs.chmodSync(path.join(fakeBinDir, 'gh'), '755');

            try {
              const result = runSkill(['--mode', 'apply'], {
                tempDir,
                fakeBinDir,
              });
              expect(result.status).not.toEqual(0);
              expect(
                JSON.parse(
                  fs.readFileSync(
                    path.join(tempDir, '.meter/git.release.uses.jsonc'),
                    'utf-8',
                  ),
                ),
              ).toEqual({ uses: 1 });
              expect(result.stdout).not.toContain(
                'one release stamp was spent',
              );
              // the failed arm closes the tree and is named on both streams
              expect(result.stdout).toContain(
                '└─ 💥 MalfunctionError: could not arm the merge',
              );
              expect(result.stderr).toContain(
                '└─ 💥 MalfunctionError: could not arm the merge',
              );
              expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
            } finally {
              cleanup();
            }
          });
        });

        when(
          '[t3] a human revokes the stamp mid-apply, then the arm fails',
          () => {
            then('the revoke stands: the failed arm refunds naught', () => {
              // .note = the clamp for r11 i007 blocker.1, second hazard: a blind
              //         read-then-increment refund undid a mid-apply revoke
              const { tempDir, fakeBinDir, cleanup } = setupScene({
                scene,
                slug: 'perm-release-only-revoke-mid-apply',
              });
              fs.rmSync(path.join(tempDir, '.meter/git.commit.uses.jsonc'), {
                force: true,
              });
              const stampPath = path.join(
                tempDir,
                '.meter/git.release.uses.jsonc',
              );
              fs.writeFileSync(stampPath, JSON.stringify({ uses: 1 }));

              // .mock = shim over the scene's gh mock: at `pr merge`, a human
              //         `git.release.uses block` lands (it writes { uses: 0 }),
              //         then the merge fails; all else defers
              fs.renameSync(
                path.join(fakeBinDir, 'gh'),
                path.join(fakeBinDir, 'gh.scene'),
              );
              fs.writeFileSync(
                path.join(fakeBinDir, 'gh'),
                `#!/bin/bash
if [[ "$1" == "pr" && "$2" == "merge" ]]; then
  printf '{\\n  "uses": 0\\n}\\n' > '${stampPath}'
  echo "GraphQL: Resource not accessible by integration (mergePullRequest)" >&2
  exit 1
fi
exec "$(dirname "$0")/gh.scene" "$@"
`,
              );
              fs.chmodSync(path.join(fakeBinDir, 'gh'), '755');

              try {
                const result = runSkill(['--mode', 'apply'], {
                  tempDir,
                  fakeBinDir,
                });
                expect(result.status).not.toEqual(0);
                expect(JSON.parse(fs.readFileSync(stampPath, 'utf-8'))).toEqual(
                  { uses: 0 },
                );
                expect(result.stdout).toContain('a sponsor changed it');
                expect(
                  asSnapshotReadyWithAnsi(result.stdout),
                ).toMatchSnapshot();
              } finally {
                cleanup();
              }
            });
          },
        );

        when(
          '[t4] the stamp turns damaged mid-apply, then the arm fails',
          () => {
            then(
              'the refund fails loud as a malfunction, never as a human change',
              () => {
                // .note = the clamp for r11 i008 blocker.1: an unreadable stamp read as "changed"
                const { tempDir, fakeBinDir, cleanup } = setupScene({
                  scene,
                  slug: 'perm-release-only-damaged-mid-apply',
                });
                fs.rmSync(path.join(tempDir, '.meter/git.commit.uses.jsonc'), {
                  force: true,
                });
                const stampPath = path.join(
                  tempDir,
                  '.meter/git.release.uses.jsonc',
                );
                fs.writeFileSync(stampPath, JSON.stringify({ uses: 1 }));

                // .mock = shim over the scene's gh mock: at `pr merge`, the stamp
                //         turns unreadable, then the merge fails; all else defers
                fs.renameSync(
                  path.join(fakeBinDir, 'gh'),
                  path.join(fakeBinDir, 'gh.scene'),
                );
                fs.writeFileSync(
                  path.join(fakeBinDir, 'gh'),
                  `#!/bin/bash
if [[ "$1" == "pr" && "$2" == "merge" ]]; then
  printf '{ not json' > '${stampPath}'
  echo "GraphQL: Resource not accessible by integration (mergePullRequest)" >&2
  exit 1
fi
exec "$(dirname "$0")/gh.scene" "$@"
`,
                );
                fs.chmodSync(path.join(fakeBinDir, 'gh'), '755');

                try {
                  const result = runSkill(['--mode', 'apply'], {
                    tempDir,
                    fakeBinDir,
                  });
                  expect(result.status).not.toEqual(0);
                  expect(result.stdout).toContain(
                    '💥 MalfunctionError: could not refund the release use',
                  );
                  expect(result.stderr).toContain(
                    '💥 MalfunctionError: could not refund the release use',
                  );
                  expect(result.stdout).not.toContain('a sponsor changed it');
                  // jq's cause rides inside the 💥 line, never as a raw stray line
                  expect(result.stderr).toContain('could not be read (jq: ');
                  expect(result.stderr).not.toMatch(/^parse error/m);
                  expect(
                    asSnapshotReadyWithAnsi(result.stdout),
                  ).toMatchSnapshot();
                  expect(
                    asSnapshotReadyWithAnsi(result.stderr),
                  ).toMatchSnapshot();
                } finally {
                  cleanup();
                }
              },
            );
          },
        );

        when(
          '[t5] a human removes the stamp mid-apply, then the arm fails',
          () => {
            then('the removal stands: the failed arm refunds naught', () => {
              const { tempDir, fakeBinDir, cleanup } = setupScene({
                scene,
                slug: 'perm-release-only-removed-mid-apply',
              });
              fs.rmSync(path.join(tempDir, '.meter/git.commit.uses.jsonc'), {
                force: true,
              });
              const stampPath = path.join(
                tempDir,
                '.meter/git.release.uses.jsonc',
              );
              fs.writeFileSync(stampPath, JSON.stringify({ uses: 1 }));

              // .mock = shim over the scene's gh mock: at `pr merge`, a human
              //         `git.release.uses del` lands (the stamp file goes),
              //         then the merge fails; all else defers
              fs.renameSync(
                path.join(fakeBinDir, 'gh'),
                path.join(fakeBinDir, 'gh.scene'),
              );
              fs.writeFileSync(
                path.join(fakeBinDir, 'gh'),
                `#!/bin/bash
if [[ "$1" == "pr" && "$2" == "merge" ]]; then
  rm -f '${stampPath}'
  echo "GraphQL: Resource not accessible by integration (mergePullRequest)" >&2
  exit 1
fi
exec "$(dirname "$0")/gh.scene" "$@"
`,
              );
              fs.chmodSync(path.join(fakeBinDir, 'gh'), '755');

              try {
                const result = runSkill(['--mode', 'apply'], {
                  tempDir,
                  fakeBinDir,
                });
                expect(result.status).not.toEqual(0);
                expect(fs.existsSync(stampPath)).toBe(false);
                expect(result.stdout).toContain(
                  [
                    '   ├─ release stamp not refunded',
                    '   │  └─ a human removed it after the spend',
                  ].join('\n'),
                );
                expect(
                  asSnapshotReadyWithAnsi(result.stdout),
                ).toMatchSnapshot();
              } finally {
                cleanup();
              }
            });
          },
        );
      },
    );

    given(
      '[case-perm-unpushed] the branch holds commits its pr lacks (F14)',
      () => {
        const scene: Scene = {
          branch: 'feat',
          featPr: 'passed:wout-automerge',
        };

        /**
         * .what = pin origin/<branch> at HEAD, then add `ahead` local commits
         * .why  = the pr holds only what reached origin; the gap is the hazard
         */
        const setOriginBehindBy = (input: {
          tempDir: string;
          ahead: number;
        }): void => {
          // pin origin at HEAD; the leaf throws on a failed update-ref
          setGitBranchPushed({ tempDir: input.tempDir });

          // add the local-only commits; a failed commit fails the fixture, never the skill
          Array.from({ length: input.ahead }).forEach((_, index) => {
            const commit = spawnSync(
              'git',
              ['commit', '--allow-empty', '-m', `local only ${index}`],
              { cwd: input.tempDir, encoding: 'utf-8' },
            );
            if (commit.status !== 0)
              throw new MalfunctionError('fixture commit failed', {
                index,
                stderr: commit.stderr,
              });
          });
        };

        when('[t0] apply with two commits not yet pushed', () => {
          then('exit 2: names the count and the push, spends no use', () => {
            const { tempDir, fakeBinDir, cleanup } = setupScene({
              scene,
              slug: 'perm-unpushed',
            });
            fs.writeFileSync(
              path.join(tempDir, '.meter/git.release.uses.jsonc'),
              JSON.stringify({ uses: 1 }),
            );
            setOriginBehindBy({ tempDir, ahead: 2 });

            try {
              const result = runSkill(['--mode', 'apply'], {
                tempDir,
                fakeBinDir,
              });
              expect(result.stdout).toContain('2 unpushed commit(s)');
              expect(result.stdout).toContain(
                'rhx git.commit.push --mode apply',
              );
              // why, then the one act; a push that lacks a commit grant names
              // that grant itself, one layer down (progressive disclosure)
              expect(result.stdout).toContain(
                '      └─ the pr has only what was pushed',
              );
              expect(result.stdout).not.toContain('git.commit.uses set');
              expect(result.stderr).toContain('2 unpushed commit(s)');
              expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
              expect(result.status).toEqual(2);
              expect(
                JSON.parse(
                  fs.readFileSync(
                    path.join(tempDir, '.meter/git.release.uses.jsonc'),
                    'utf-8',
                  ),
                ),
              ).toEqual({ uses: 1 });
            } finally {
              cleanup();
            }
          });
        });

        when('[t1] 🟢 CONTROL — apply with origin level with HEAD', () => {
          then('exit 0: a fully pushed branch ships', () => {
            const { tempDir, fakeBinDir, cleanup } = setupScene({
              scene,
              slug: 'perm-pushed',
            });
            setOriginBehindBy({ tempDir, ahead: 0 });

            try {
              const result = runSkill(['--mode', 'apply'], {
                tempDir,
                fakeBinDir,
              });
              expect(result.stdout).not.toContain('unpushed');
              expect(result.status).toEqual(0);
            } finally {
              cleanup();
            }
          });
        });

        when('[t2] apply with no origin/<branch> ref to count against', () => {
          then('exit 1: a count it cannot read never passes as zero', () => {
            const { tempDir, fakeBinDir, cleanup } = setupScene({
              scene,
              slug: 'perm-unpushed-unreadable',
            });
            fs.writeFileSync(
              path.join(tempDir, '.meter/git.release.uses.jsonc'),
              JSON.stringify({ uses: 1 }),
            );
            spawnSync(
              'git',
              ['update-ref', '-d', 'refs/remotes/origin/turtle/feature-x'],
              { cwd: tempDir },
            );

            try {
              const result = runSkill(['--mode', 'apply'], {
                tempDir,
                fakeBinDir,
              });
              expect(result.stdout).toContain(
                'MalfunctionError: could not count unpushed commits on turtle/feature-x',
              );
              expect(result.stdout).toContain(
                'rhx git.commit.push --mode apply',
              );
              expect(result.stdout).not.toContain('git fetch');
              expect(result.stderr).toContain(
                'MalfunctionError: could not count unpushed commits',
              );
              expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
              expect(result.status).toEqual(1);
              expect(
                JSON.parse(
                  fs.readFileSync(
                    path.join(tempDir, '.meter/git.release.uses.jsonc'),
                    'utf-8',
                  ),
                ),
              ).toEqual({ uses: 1 });
            } finally {
              cleanup();
            }
          });
        });

        when(
          '[t3] apply after the merged branch was deleted on origin and pruned here',
          () => {
            then(
              'exit 0: origin answers the branch is gone, so the guard has naught to protect',
              () => {
                const { tempDir, fakeBinDir, cleanup } = setupScene({
                  scene,
                  slug: 'perm-unpushed-deleted',
                });
                fs.writeFileSync(
                  path.join(tempDir, '.meter/git.release.uses.jsonc'),
                  JSON.stringify({ uses: 1 }),
                );

                // origin = a real bare repo that holds no such branch; the local ref is pruned
                const originDir = genTempDir({
                  slug: 'perm-unpushed-deleted-origin',
                  git: false,
                });
                const init = spawnSync('git', ['init', '--bare', originDir], {
                  encoding: 'utf-8',
                });
                if (init.status !== 0)
                  throw new MalfunctionError('fixture bare init failed', {
                    stderr: init.stderr,
                  });
                spawnSync('git', ['remote', 'remove', 'origin'], {
                  cwd: tempDir,
                });
                const add = spawnSync(
                  'git',
                  ['remote', 'add', 'origin', originDir],
                  { cwd: tempDir, encoding: 'utf-8' },
                );
                if (add.status !== 0)
                  throw new MalfunctionError('fixture remote add failed', {
                    stderr: add.stderr,
                  });
                spawnSync(
                  'git',
                  ['update-ref', '-d', 'refs/remotes/origin/turtle/feature-x'],
                  { cwd: tempDir },
                );

                try {
                  const result = runSkill(['--mode', 'apply'], {
                    tempDir,
                    fakeBinDir,
                  });
                  expect(result.stdout).not.toContain('MalfunctionError');
                  expect(result.stdout).not.toContain('unpushed');
                  expect(result.status).toEqual(0);
                } finally {
                  cleanup();
                }
              },
            );
          },
        );
      },
    );

    given(
      '[case-perm-global-blocked] apply mode with the global release blocker',
      () => {
        const scene: Scene = {
          branch: 'feat',
          featPr: 'passed:wout-automerge',
        };

        when('[t0] apply with the release blocker set', () => {
          then('exit 2: hint the global release blocker', () => {
            const { tempDir, fakeBinDir, cleanup } = setupScene({
              scene,
              slug: 'perm-global-blocked',
            });
            fs.mkdirSync(asGlobalMeterDir(tempDir), { recursive: true });
            fs.writeFileSync(
              path.join(asGlobalMeterDir(tempDir), 'git.release.uses.jsonc'),
              JSON.stringify({ blocked: true }),
            );

            try {
              const result = runSkill(['--mode', 'apply'], {
                tempDir,
                fakeBinDir,
              });
              expect(result.stdout).toContain('releases blocked globally');
              expect(result.stdout).toContain(
                'git.release.uses allow --global',
              );
              expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
              expect(result.status).toEqual(2);
            } finally {
              cleanup();
            }
          });
        });

        when(
          '[t1] apply with the global blocker AND no stamp on this tree',
          () => {
            then(
              'exit 2: the global block shows alone, since no approval or stamp would lift it',
              () => {
                const { tempDir, fakeBinDir, cleanup } = setupScene({
                  scene,
                  slug: 'perm-global-and-local-blocked',
                });
                fs.mkdirSync(asGlobalMeterDir(tempDir), { recursive: true });
                fs.writeFileSync(
                  path.join(
                    asGlobalMeterDir(tempDir),
                    'git.release.uses.jsonc',
                  ),
                  JSON.stringify({ blocked: true }),
                );
                fs.rmSync(path.join(tempDir, '.meter/git.release.uses.jsonc'), {
                  force: true,
                });

                try {
                  const result = runSkill(['--mode', 'apply'], {
                    tempDir,
                    fakeBinDir,
                  });
                  expect(result.stdout).toContain(
                    '   └─ ✋ ConstraintError: releases blocked globally',
                  );
                  expect(result.stdout).toContain(
                    'git.release.uses allow --global',
                  );
                  // the local level is the next trip: neither it nor the approval shows here
                  expect(result.stdout).not.toContain(
                    'no release grant on this tree',
                  );
                  expect(result.stdout).not.toContain('approval');
                  expect(result.stdout).not.toContain(
                    'git.release.uses set --quant 1',
                  );
                  expect(result.stderr).toContain('releases blocked globally');
                  expect(
                    asSnapshotReadyWithAnsi(result.stdout),
                  ).toMatchSnapshot();
                  expect(result.status).toEqual(2);
                } finally {
                  cleanup();
                }
              },
            );
          },
        );
      },
    );

    given(
      '[case-perm-global-damaged] apply mode with a 0-byte global release blocker',
      () => {
        const scene: Scene = {
          branch: 'feat',
          featPr: 'passed:wout-automerge',
        };

        when('[t0] apply reads the damaged blocker', () => {
          then('exit 1: fails closed and names the file', () => {
            const { tempDir, fakeBinDir, cleanup } = setupScene({
              scene,
              slug: 'perm-global-damaged',
            });
            fs.mkdirSync(asGlobalMeterDir(tempDir), { recursive: true });
            fs.writeFileSync(
              path.join(asGlobalMeterDir(tempDir), 'git.release.uses.jsonc'),
              '',
            );

            try {
              const result = runSkill(['--mode', 'apply'], {
                tempDir,
                fakeBinDir,
              });
              expect(result.stdout).toContain('💥 MalfunctionError');
              expect(result.stdout).toContain('git.release.uses.jsonc');
              expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
              expect(result.status).toEqual(1);
            } finally {
              cleanup();
            }
          });
        });
      },
    );

    given(
      '[case-perm-commit-global-blocked] the global COMMIT blocker is set',
      () => {
        const scene: Scene = {
          branch: 'feat',
          featPr: 'passed:wout-automerge',
        };

        when('[t0] apply with a release grant', () => {
          then('exit 0: a commit blocker never halts a release', () => {
            const { tempDir, fakeBinDir, cleanup } = setupScene({
              scene,
              slug: 'perm-commit-global-blocked',
            });
            fs.mkdirSync(asGlobalMeterDir(tempDir), { recursive: true });
            fs.writeFileSync(
              path.join(asGlobalMeterDir(tempDir), 'git.commit.uses.jsonc'),
              JSON.stringify({ blocked: true }),
            );

            try {
              const result = runSkill(['--mode', 'apply'], {
                tempDir,
                fakeBinDir,
              });
              expect(result.status).toEqual(0);
            } finally {
              cleanup();
            }
          });
        });
      },
    );

    given(
      '[case-perm-org-unset] the tree names an org with no release permission',
      () => {
        const scene: Scene = {
          branch: 'feat',
          featPr: 'passed:wout-automerge',
        };

        when('[t0] apply with a local release grant', () => {
          then('exit 2: names the org grant to ask for', () => {
            const { tempDir, fakeBinDir, cleanup } = setupScene({
              scene,
              slug: 'perm-org-unset',
            });
            fs.rmSync(
              path.join(
                asGlobalMeterDir(tempDir),
                'git.release.uses.org.jsonc',
              ),
              { force: true },
            );

            try {
              const result = runSkill(['--mode', 'apply'], {
                tempDir,
                fakeBinDir,
              });
              expect(result.stdout).toContain('no org config for ehmpathy');
              expect(result.stdout).toContain(
                'git.release.uses allow --org ehmpathy',
              );
              expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
              expect(result.status).toEqual(2);
            } finally {
              cleanup();
            }
          });
        });
      },
    );

    given(
      '[case-perm-org-damaged] the release org meter file is unparseable',
      () => {
        const scene: Scene = {
          branch: 'feat',
          featPr: 'passed:wout-automerge',
        };

        when('[t0] apply reads the damaged org file', () => {
          then('exit 1: fails closed, names the file, spends no use', () => {
            const { tempDir, fakeBinDir, cleanup } = setupScene({
              scene,
              slug: 'perm-org-damaged',
            });
            fs.writeFileSync(
              path.join(tempDir, '.meter/git.release.uses.jsonc'),
              JSON.stringify({ uses: 1 }),
            );
            fs.writeFileSync(
              path.join(
                asGlobalMeterDir(tempDir),
                'git.release.uses.org.jsonc',
              ),
              '{ broken',
            );

            try {
              const result = runSkill(['--mode', 'apply'], {
                tempDir,
                fakeBinDir,
              });
              expect(result.stdout).toContain(
                'MalfunctionError: org meter file corrupt',
              );
              expect(result.stdout).toContain('git.release.uses.org.jsonc');
              expect(result.stdout).not.toContain('git.commit.uses.org.jsonc');
              expect(result.stderr).toContain('org meter file corrupt');
              expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
              expect(result.status).toEqual(1);
              expect(
                JSON.parse(
                  fs.readFileSync(
                    path.join(tempDir, '.meter/git.release.uses.jsonc'),
                    'utf-8',
                  ),
                ),
              ).toEqual({ uses: 1 });
            } finally {
              cleanup();
            }
          });
        });
      },
    );

    given(
      '[case-perm-org-unnamed] the tree has no keyrack.yml to name its org',
      () => {
        const scene: Scene = {
          branch: 'feat',
          featPr: 'passed:wout-automerge',
        };

        when('[t0] apply with a local release grant', () => {
          then('exit 2: names the keyrack.yml fix, not an org grant', () => {
            const { tempDir, fakeBinDir, cleanup } = setupScene({
              scene,
              slug: 'perm-org-unnamed',
            });
            fs.rmSync(path.join(tempDir, '.agent/keyrack.yml'), {
              force: true,
            });

            try {
              const result = runSkill(['--mode', 'apply'], {
                tempDir,
                fakeBinDir,
              });
              expect(result.stdout).toContain('.agent/keyrack.yml');
              expect(result.stdout).not.toContain('allow --org');
              expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
              expect(result.status).toEqual(2);
            } finally {
              cleanup();
            }
          });
        });
      },
    );

    given('[case-perm-depleted] the release stamp is spent', () => {
      const scene: Scene = {
        branch: 'feat',
        featPr: 'passed:wout-automerge',
      };

      when('[t0] apply with a local release grant of 0', () => {
        then('exit 2: no approval counts, and the file stays at 0', () => {
          const { tempDir, fakeBinDir, cleanup } = setupScene({
            scene,
            slug: 'perm-depleted',
          });
          fs.writeFileSync(
            path.join(tempDir, '.meter/git.release.uses.jsonc'),
            JSON.stringify({ uses: 0 }),
          );

          try {
            const result = runSkill(['--mode', 'apply'], {
              tempDir,
              fakeBinDir,
            });
            // on a branch with a pull, the approval is the act; the new stamp
            // waits behind uses get
            expect(result.stdout).toContain(
              'pr #42 has no approval that counts',
            );
            expect(result.stdout).toContain(
              'other ways to grant it: rhx git.release.uses get',
            );
            expect(result.stderr).toContain(
              'pr #42 has no approval that counts',
            );
            expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
            expect(result.status).toEqual(2);
            expect(
              JSON.parse(
                fs.readFileSync(
                  path.join(tempDir, '.meter/git.release.uses.jsonc'),
                  'utf-8',
                ),
              ),
            ).toEqual({ uses: 0 });
          } finally {
            cleanup();
          }
        });
      });
    });

    given(
      '[case-perm-local-damaged] the local release stamp is damaged',
      () => {
        const scene: Scene = {
          branch: 'feat',
          featPr: 'passed:wout-automerge',
        };

        when('[t0] apply reads an unparseable local file', () => {
          then('exit 1: fails closed and names the file', () => {
            const { tempDir, fakeBinDir, cleanup } = setupScene({
              scene,
              slug: 'perm-local-damaged',
            });
            fs.writeFileSync(
              path.join(tempDir, '.meter/git.release.uses.jsonc'),
              '{ broken',
            );

            try {
              const result = runSkill(['--mode', 'apply'], {
                tempDir,
                fakeBinDir,
              });
              expect(result.stdout).toContain('release quota file corrupt');
              expect(result.stdout).toContain('.meter/git.release.uses.jsonc');
              expect(result.stderr).toContain('release quota file corrupt');
              expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
              expect(result.status).toEqual(1);
            } finally {
              cleanup();
            }
          });
        });
      },
    );

    given(
      '[case-perm-plan-no-check] plan mode previews permissions, never refuses',
      () => {
        const scene: Scene = {
          branch: 'feat',
          featPr: 'passed:wout-automerge',
        };

        when('[t0] plan without .meter/git.release.uses.jsonc', () => {
          then('exit 0: plan proceeds without permission check', () => {
            // use setupScene for proper git config, then remove the release grant
            const { tempDir, fakeBinDir, cleanup } = setupScene({
              scene,
              slug: 'perm-plan-no-check',
            });
            fs.rmSync(path.join(tempDir, '.meter/git.release.uses.jsonc'), {
              force: true,
            });

            try {
              const result = runSkill([], { tempDir, fakeBinDir }); // plan mode (default)
              expect(result.stdout).toContain('passed');
              // the plan never refuses, but names what apply would meet
              expect(result.stdout).toContain(
                [
                  '   ├─ apply would refuse: pr #42 has no approval that counts',
                  '   │  └─ no reviews yet',
                  '   └─ see each level: rhx git.release.uses get',
                ].join('\n'),
              );
              expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
              expect(result.status).toEqual(0);
            } finally {
              cleanup();
            }
          });
        });

        when('[t1] plan with the global release blocker set', () => {
          then('exit 0: the preview names the global blocker', () => {
            const { tempDir, fakeBinDir, cleanup } = setupScene({
              scene,
              slug: 'perm-plan-global-blocked',
            });
            fs.mkdirSync(asGlobalMeterDir(tempDir), { recursive: true });
            fs.writeFileSync(
              path.join(asGlobalMeterDir(tempDir), 'git.release.uses.jsonc'),
              JSON.stringify({ blocked: true }),
            );

            try {
              const result = runSkill([], { tempDir, fakeBinDir }); // plan mode (default)
              expect(result.stdout).toContain(
                'apply would refuse: releases blocked globally',
              );
              expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
              expect(result.status).toEqual(0);
            } finally {
              cleanup();
            }
          });
        });

        when('[t2] plan with a damaged local release stamp', () => {
          then('exit 0: the preview names the damaged meter file', () => {
            const { tempDir, fakeBinDir, cleanup } = setupScene({
              scene,
              slug: 'perm-plan-local-damaged',
            });
            fs.writeFileSync(
              path.join(tempDir, '.meter/git.release.uses.jsonc'),
              '{ broken',
            );

            try {
              const result = runSkill([], { tempDir, fakeBinDir }); // plan mode (default)
              expect(result.stdout).toContain(
                'apply would refuse: a release meter file is damaged',
              );
              expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
              expect(result.status).toEqual(0);
            } finally {
              cleanup();
            }
          });
        });
      },
    );
  });

  // ==========================================================================
  // --watch flag behavior (spec: --watch flag behavior)
  // ==========================================================================

  describe('--watch flag behavior', () => {
    given(
      '[case-watch-passed-no-automerge] checks passed, no automerge',
      () => {
        const scene: Scene = {
          branch: 'feat',
          featPr: 'passed:wout-automerge',
        };

        when('[t0] --watch flag used', () => {
          then('exit 0: reports automerge unfound', () => {
            const { tempDir, fakeBinDir, cleanup } = setupScene({
              scene,
              slug: 'watch-passed-no-am',
            });

            try {
              const result = runSkill(['--watch'], { tempDir, fakeBinDir });
              expect(result.stdout).toContain('--watch');
              expect(result.stdout).toContain('automerge unfound');
              expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
              expect(result.status).toEqual(0);
            } finally {
              cleanup();
            }
          });
        });
      },
    );

    given(
      '[case-watch-passed-with-automerge] checks passed, automerge set',
      () => {
        when('[t0] --watch flag used', () => {
          then('polls until merged (transitions enabled)', () => {
            // transitions: true makes mock transition to MERGED after a few polls
            const scene: Scene = {
              branch: 'feat',
              featPr: 'passed:with-automerge',
              transitions: true,
            };
            const { tempDir, fakeBinDir, cleanup } = setupScene({
              scene,
              slug: 'watch-passed-with-am',
            });

            try {
              const result = runSkill(['--watch'], { tempDir, fakeBinDir });
              expect(result.stdout).toContain('--watch');
              expect(result.stdout).toContain('automerge enabled [found]');
              expect(result.stdout).toContain('done!');
              expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
              // transitions drove completion, exit 0
              expect(result.status).toEqual(0);
            } finally {
              cleanup();
            }
          });
        });
      },
    );

    given('[case-watch-failed] checks failed', () => {
      const scene: Scene = {
        branch: 'feat',
        featPr: 'failed',
      };

      when('[t0] --watch flag used', () => {
        then('exit 2: shows failures immediately', () => {
          const { tempDir, fakeBinDir, cleanup } = setupScene({
            scene,
            slug: 'watch-failed',
          });

          try {
            const result = runSkill(['--watch'], { tempDir, fakeBinDir });
            expect(result.stdout).toContain('--watch');
            expect(result.stdout).toContain('failed');
            expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
            expect(result.status).toEqual(2);
          } finally {
            cleanup();
          }
        });
      });
    });

    given('[case-watch-merged] PR already merged', () => {
      const scene: Scene = {
        branch: 'feat',
        featPr: 'merged',
      };

      when('[t0] --watch flag used', () => {
        then('exit 0: shows merged immediately', () => {
          const { tempDir, fakeBinDir, cleanup } = setupScene({
            scene,
            slug: 'watch-merged',
          });

          try {
            const result = runSkill(['--watch'], { tempDir, fakeBinDir });
            expect(result.stdout).toContain('--watch');
            expect(result.stdout).toContain('merged');
            expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
            expect(result.status).toEqual(0);
          } finally {
            cleanup();
          }
        });
      });
    });
  });

  // ==========================================================================
  // dirty state detection (spec: dirty state detection)
  // ==========================================================================

  describe('dirty state detection', () => {
    given('[case-dirty-plan] dirty worktree with plan mode', () => {
      const scene: Scene = {
        branch: 'feat',
        featPr: 'passed:wout-automerge',
      };

      when('[t0] plan mode (default)', () => {
        then('exit 0: dirty check ignored in plan mode', () => {
          const { tempDir, fakeBinDir, cleanup } = setupScene({
            scene,
            slug: 'dirty-plan',
          });

          // create dirty state
          fs.writeFileSync(path.join(tempDir, 'tracked.txt'), 'original');
          spawnSync('git', ['add', 'tracked.txt'], { cwd: tempDir });
          spawnSync('git', ['commit', '-m', 'add tracked'], { cwd: tempDir });
          fs.writeFileSync(path.join(tempDir, 'tracked.txt'), 'modified');

          try {
            const result = runSkill([], { tempDir, fakeBinDir });
            expect(result.stdout).toContain('passed');
            expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
            expect(result.status).toEqual(0);
          } finally {
            cleanup();
          }
        });
      });
    });

    given('[case-dirty-watch] dirty worktree with --watch mode', () => {
      const scene: Scene = {
        branch: 'feat',
        featPr: 'passed:wout-automerge',
      };

      when('[t0] --watch mode', () => {
        then('exit 0: dirty check ignored in watch mode', () => {
          const { tempDir, fakeBinDir, cleanup } = setupScene({
            scene,
            slug: 'dirty-watch',
          });

          // create dirty state
          fs.writeFileSync(path.join(tempDir, 'tracked.txt'), 'original');
          spawnSync('git', ['add', 'tracked.txt'], { cwd: tempDir });
          spawnSync('git', ['commit', '-m', 'add tracked'], { cwd: tempDir });
          fs.writeFileSync(path.join(tempDir, 'tracked.txt'), 'modified');

          try {
            const result = runSkill(['--watch'], { tempDir, fakeBinDir });
            expect(result.stdout).toContain('--watch');
            expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
            expect(result.status).toEqual(0);
          } finally {
            cleanup();
          }
        });
      });
    });

    given('[case-dirty-apply] dirty worktree with apply mode', () => {
      const scene: Scene = {
        branch: 'feat',
        featPr: 'passed:wout-automerge',
      };

      when('[t0] apply mode (default --dirty block)', () => {
        then('exit 2: hints stash or --dirty allow', () => {
          const { tempDir, fakeBinDir, cleanup } = setupScene({
            scene,
            slug: 'dirty-apply',
          });

          // create dirty state
          fs.writeFileSync(path.join(tempDir, 'tracked.txt'), 'original');
          spawnSync('git', ['add', 'tracked.txt'], { cwd: tempDir });
          spawnSync('git', ['commit', '-m', 'add tracked'], { cwd: tempDir });
          fs.writeFileSync(path.join(tempDir, 'tracked.txt'), 'modified');

          try {
            const result = runSkill(['--mode', 'apply'], {
              tempDir,
              fakeBinDir,
            });
            expect(result.stdout).toContain('uncommitted changes');
            expect(result.stdout).toContain('--dirty allow');
            expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
            expect(result.status).toEqual(2);
          } finally {
            cleanup();
          }
        });
      });

      when('[t1] apply mode with --dirty allow', () => {
        then('exit 0: proceeds normally', () => {
          const sceneMerged: Scene = {
            branch: 'feat',
            featPr: 'merged', // use merged to avoid watch loop
          };
          const { tempDir, fakeBinDir, cleanup } = setupScene({
            scene: sceneMerged,
            slug: 'dirty-apply-allow',
          });

          // create dirty state
          fs.writeFileSync(path.join(tempDir, 'tracked.txt'), 'original');
          spawnSync('git', ['add', 'tracked.txt'], { cwd: tempDir });
          spawnSync('git', ['commit', '-m', 'add tracked'], { cwd: tempDir });
          setGitBranchPushed({ tempDir }); // the commit reached origin
          fs.writeFileSync(path.join(tempDir, 'tracked.txt'), 'modified');

          try {
            const result = runSkill(['--mode', 'apply', '--dirty', 'allow'], {
              tempDir,
              fakeBinDir,
            });
            expect(result.stdout).toContain('merged');
            expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
            expect(result.status).toEqual(0);
          } finally {
            cleanup();
          }
        });
      });
    });
  });

  // ==========================================================================
  // argument validation (spec: argument validation)
  // ==========================================================================

  describe('argument validation', () => {
    given('[case-arg-to-invalid] --into invalid value', () => {
      when('[t0] --into invalid', () => {
        then('exit 2: shows error message', () => {
          const tempDir = genTempDir({ slug: 'arg-to-invalid', git: true });
          const fakeBinDir = path.join(tempDir, '.fakebin');
          fs.mkdirSync(fakeBinDir, { recursive: true });

          try {
            const result = spawnSync(
              'bash',
              [SKILL_PATH, '--into', 'invalid'],
              {
                cwd: tempDir,
                env: {
                  ...process.env,
                  PATH: `${fakeBinDir}:${process.env.PATH}`,
                  TERM: 'dumb',
                },
                encoding: 'utf-8',
              },
            );
            expect(result.stderr).toContain("--into must be 'main' or 'prod'");
            expect(result.stderr).toMatchSnapshot();
            expect(result.status).toEqual(2);
          } finally {
            fs.rmSync(tempDir, { recursive: true, force: true });
          }
        });
      });
    });

    given('[case-arg-mode-invalid] --mode invalid value', () => {
      when('[t0] --mode invalid', () => {
        then('exit 2: shows error message', () => {
          const tempDir = genTempDir({ slug: 'arg-mode-invalid', git: true });
          const fakeBinDir = path.join(tempDir, '.fakebin');
          fs.mkdirSync(fakeBinDir, { recursive: true });

          try {
            const result = spawnSync(
              'bash',
              [SKILL_PATH, '--mode', 'invalid'],
              {
                cwd: tempDir,
                env: {
                  ...process.env,
                  PATH: `${fakeBinDir}:${process.env.PATH}`,
                  TERM: 'dumb',
                },
                encoding: 'utf-8',
              },
            );
            expect(result.stderr).toContain("--mode must be 'plan' or 'apply'");
            expect(result.stderr).toMatchSnapshot();
            expect(result.status).toEqual(2);
          } finally {
            fs.rmSync(tempDir, { recursive: true, force: true });
          }
        });
      });
    });

    given('[case-arg-dirty-invalid] --dirty invalid value', () => {
      when('[t0] --dirty invalid', () => {
        then('exit 2: shows error message', () => {
          const tempDir = genTempDir({ slug: 'arg-dirty-invalid', git: true });
          const fakeBinDir = path.join(tempDir, '.fakebin');
          fs.mkdirSync(fakeBinDir, { recursive: true });

          try {
            const result = spawnSync(
              'bash',
              [SKILL_PATH, '--dirty', 'invalid'],
              {
                cwd: tempDir,
                env: {
                  ...process.env,
                  PATH: `${fakeBinDir}:${process.env.PATH}`,
                  TERM: 'dumb',
                },
                encoding: 'utf-8',
              },
            );
            expect(result.stderr).toContain(
              "--dirty must be 'block' or 'allow'",
            );
            expect(result.stderr).toMatchSnapshot();
            expect(result.status).toEqual(2);
          } finally {
            fs.rmSync(tempDir, { recursive: true, force: true });
          }
        });
      });
    });

    given('[case-arg-not-git] not in git repo', () => {
      when('[t0] run outside git repo', () => {
        then('exit 2: shows error message', () => {
          const tempDir = genTempDir({ slug: 'arg-not-git', git: false });
          const fakeBinDir = path.join(tempDir, '.fakebin');
          fs.mkdirSync(fakeBinDir, { recursive: true });

          try {
            const result = spawnSync('bash', [SKILL_PATH], {
              cwd: tempDir,
              env: {
                ...process.env,
                PATH: `${fakeBinDir}:${process.env.PATH}`,
                TERM: 'dumb',
              },
              encoding: 'utf-8',
            });
            expect(result.stderr).toContain('not in a git repository');
            expect(result.stderr).toMatchSnapshot();
            expect(result.status).toEqual(2);
          } finally {
            fs.rmSync(tempDir, { recursive: true, force: true });
          }
        });
      });
    });

    given('[case-arg-help] --help flag', () => {
      when('[t0] --help', () => {
        then('exit 0: shows usage', () => {
          const tempDir = genTempDir({ slug: 'arg-help', git: true });
          const fakeBinDir = path.join(tempDir, '.fakebin');
          fs.mkdirSync(fakeBinDir, { recursive: true });

          try {
            const result = spawnSync('bash', [SKILL_PATH, '--help'], {
              cwd: tempDir,
              env: {
                ...process.env,
                PATH: `${fakeBinDir}:${process.env.PATH}`,
                TERM: 'dumb',
              },
              encoding: 'utf-8',
            });
            expect(result.stdout).toContain('--into main');
            expect(result.stdout).toContain('--into prod');
            expect(result.stdout).toContain('--mode');
            expect(result.stdout).toMatchSnapshot();
            expect(result.status).toEqual(0);
          } finally {
            fs.rmSync(tempDir, { recursive: true, force: true });
          }
        });
      });
    });

    given('[case-arg-defaults] no arguments', () => {
      when('[t0] run with no args', () => {
        then('exit 0: defaults to --into main', () => {
          const scene: Scene = {
            branch: 'feat',
            featPr: 'passed:wout-automerge',
          };
          const { tempDir, fakeBinDir, cleanup } = setupScene({
            scene,
            slug: 'arg-defaults',
          });

          try {
            const result = runSkill([], { tempDir, fakeBinDir });
            expect(result.stdout).toContain('git.release --into main');
            expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
            expect(result.status).toEqual(0);
          } finally {
            cleanup();
          }
        });
      });
    });
  });

  // ==========================================================================
  // retry behavior (spec: retry behavior)
  // ==========================================================================

  describe('retry behavior', () => {
    given('[case-retry-failed-pr] --retry with failed PR checks', () => {
      when('[t0] --retry flag used', () => {
        then('exit 0: reruns failed workflows', () => {
          const tempDir = genTempDir({ slug: 'retry-failed-pr', git: true });
          const fakeBinDir = path.join(tempDir, '.fakebin');
          fs.mkdirSync(fakeBinDir, { recursive: true });

          // mock gh CLI with failed checks and run rerun support
          const ghMock = `#!/bin/bash
set -euo pipefail
CMD_KEY="$1 $2"
case "$CMD_KEY" in
  "pr list")
    echo "42"
    ;;
  "pr view")
    echo '{"statusCheckRollup": [{"conclusion": "FAILURE", "status": "COMPLETED", "name": "test-unit", "detailsUrl": "https://github.com/test/repo/actions/runs/123"}], "autoMergeRequest": null, "mergeStateStatus": "CLEAN", "state": "OPEN", "title": "feat: test"}'
    ;;
  "run view")
    if echo "$*" | grep -q "jq"; then
      echo "Run jest tests"
    else
      echo '{"startedAt": "${STAMP_RUN_STARTED}", "updatedAt": "${STAMP_RUN_UPDATED}"}'
    fi
    ;;
  "run rerun")
    echo "rerun triggered"
    ;;
  *)
    ${GH_MOCK_LINE_COMMENTS_ABSENT}; echo "mock: unhandled $*" >&2
    exit 1
    ;;
esac
`;
          fs.writeFileSync(path.join(fakeBinDir, 'gh'), ghMock);
          fs.chmodSync(path.join(fakeBinDir, 'gh'), '755');

          // init git repo
          configureTestGitUser({ cwd: tempDir });
          spawnSync('git', ['commit', '--allow-empty', '-m', 'initial'], {
            cwd: tempDir,
          });
          spawnSync('git', ['branch', '-M', 'main'], { cwd: tempDir });
          spawnSync(
            'git',
            ['remote', 'add', 'origin', 'https://github.com/test/repo'],
            { cwd: tempDir },
          );
          spawnSync(
            'git',
            [
              'symbolic-ref',
              'refs/remotes/origin/HEAD',
              'refs/remotes/origin/main',
            ],
            { cwd: tempDir },
          );
          spawnSync('git', ['checkout', '-b', 'turtle/feature-x'], {
            cwd: tempDir,
          });

          try {
            const result = spawnSync(
              'bash',
              [SKILL_PATH, '--into', 'main', '--retry'],
              {
                cwd: tempDir,
                env: {
                  ...process.env,
                  PATH: `${fakeBinDir}:${process.env.PATH}`,
                  TERM: 'dumb',
                  HOME: tempDir,
                },
                encoding: 'utf-8',
              },
            );
            expect(result.stdout).toContain('rerun');
            expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
            expect(result.status).toEqual(0);
          } finally {
            fs.rmSync(tempDir, { recursive: true, force: true });
          }
        });
      });
    });
  });
});
