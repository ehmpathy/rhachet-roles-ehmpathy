import { spawnSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import { genTempDir, given, then, useThen, when } from 'test-fns';

/**
 * .what = one get_watch_token read at a repo root, by the keyrack spot of the
 *         `--auth as-ehmpath` walk: the status and the token it leaves
 * .why  = the daemon reads its token through #1663's walk, cwd at a watched root;
 *         the status word is what the pause names its fix by
 * .mock = rhachet, a stub at the repo root's node_modules/.bin that prints one keyrack
 *         reply and one stderr line
 * .why  = a locked or granted reply on demand; the real keyrack read is proven in
 *         git.pull.watch.rhachet.real.integration.test.ts, the real walk in
 *         keyrack.operations.walk.real.integration.test.ts
 */
const SKILL_DIR = __dirname;

/**
 * .what = a scene: a git repo root with a stub rhachet, and a key dir
 */
const genScene = (input: {
  slug: string;
  reply: string;
  stderr: string;
}): { root: string; keyDir: string } => {
  const dir = genTempDir({ slug: input.slug, git: false });
  const root = path.join(dir, 'repo');
  const keyDir = path.join(dir, 'key');
  fs.mkdirSync(path.join(root, 'node_modules/.bin'), { recursive: true });
  spawnSync('git', ['init', '--quiet'], { cwd: root });
  fs.mkdirSync(keyDir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'reply.json'), input.reply);
  fs.writeFileSync(path.join(dir, 'reply.err'), input.stderr);
  const stub = path.join(root, 'node_modules/.bin/rhachet');
  fs.writeFileSync(
    stub,
    [
      '#!/bin/bash',
      `while IFS= read -r line || [[ -n "$line" ]]; do printf '%s\\n' "$line"; done <"${path.join(dir, 'reply.json')}"`,
      `while IFS= read -r line || [[ -n "$line" ]]; do printf '%s\\n' "$line" >&2; done <"${path.join(dir, 'reply.err')}"`,
      'exit 0',
    ].join('\n'),
  );
  fs.chmodSync(stub, 0o755);
  return { root, keyDir };
};

/**
 * .what = one get_watch_token read under the scene; the token state it left
 * .note = no stub gh is declared, so under NODE_ENV=test the walk asks github naught
 */
const runRead = (scene: {
  root: string;
  keyDir: string;
}): { status: string; token: string; fault: string; source: string } => {
  const { EHMPATH_GH_STUB: _stub, ...env } = process.env;
  const result = spawnSync(
    '/bin/bash',
    [
      '-c',
      [
        `source "${path.join(SKILL_DIR, 'git.pull.watch.operations.sh')}"`,
        `source "${path.join(SKILL_DIR, 'git.pull.watch.token.sh')}"`,
        `KEY_DIR="${scene.keyDir}"`,
        `get_watch_token "${scene.root}" as-ehmpath-via-keyrack`,
        `printf '%s\\n%s\\n%s\\n%s\\n' "$WATCH_TOKEN_STATUS" "$WATCH_TOKEN" "$WATCH_TOKEN_FAULT" "$WATCH_TOKEN_SOURCE"`,
      ].join('\n'),
    ],
    { encoding: 'utf-8', env: { ...env, NODE_ENV: 'test' } },
  );
  const [status = '', token = '', fault = '', source = ''] = (
    result.stdout ?? ''
  ).split('\n');
  return { status, token, fault, source };
};

describe('git.pull.watch token read at a root', () => {
  given('[case1] keyrack grants the token, and says a line on stderr', () => {
    when('[t0] get_watch_token runs under the daemon key dir', () => {
      const result = useThen('the read runs', async () =>
        runRead(
          genScene({
            slug: 'watch-token-root-granted',
            reply: JSON.stringify({
              status: 'granted',
              grant: { key: { secret: 'ghs_test_seaturtle' } },
            }),
            stderr: '🔐 keyrack: a note from the read',
          }),
        ),
      );
      then('the grant reads, from the keyrack spot', () => {
        expect(result.status).toEqual('granted');
        expect(result.token).toEqual('ghs_test_seaturtle');
        expect(result.source).toEqual('keyrack');
      });
    });
  });

  given('[case2] keyrack answers the key is locked', () => {
    when('[t0] get_watch_token runs under the daemon key dir', () => {
      const result = useThen('the read runs', async () =>
        runRead(
          genScene({
            slug: 'watch-token-root-locked',
            reply: JSON.stringify({ status: 'locked' }),
            stderr: [
              '🔐 keyrack',
              '   ├─ ✋ ConstraintError: the key is locked',
              '   └─ ran: keyrack get',
            ].join('\n'),
          }),
        ),
      );
      then('the status is locked, with no token and no fault', () => {
        expect(result.status).toEqual('locked');
        expect(result.token).toEqual('');
        expect(result.fault).toEqual('');
      });
    });
  });

  given('[case3] a watch record names no repo root', () => {
    when('[t0] get_watch_token runs with an empty root', () => {
      const result = useThen('the read runs', async () => {
        const scene = genScene({
          slug: 'watch-token-root-rootless',
          reply: JSON.stringify({
            status: 'granted',
            grant: { key: { secret: 'ghs_never_read' } },
          }),
          stderr: '',
        });
        return runRead({ ...scene, root: '' });
      });
      then('it fails loud: no keyrack read from the daemon cwd', () => {
        expect(result.status).toEqual('fault');
        expect(result.token).toEqual('');
        expect(result.fault).toEqual('no repo root named');
      });
    });
  });
});

/**
 * .what = the builtin cause read must name the cause the pipe chain names
 * .why  = set_watch_fault_cause_of_file replaces as_watch_fault_cause on the token
 *         read; a cause that drifted would mislabel every keyrack fault note
 */
const CAUSE_CASES = [
  {
    description: 'the first error line, its tree glyphs dropped',
    stderr:
      '🔐 keyrack\n   ├─ ✋ ConstraintError: locked\n   └─ ran: keyrack get\n',
  },
  {
    description: 'the last text line where no error line stands',
    stderr: 'first line\nlast line\n\n   \n',
  },
  {
    description: 'the first of two error lines',
    stderr: 'MalfunctionError: one\nConstraintError: two\n',
  },
  {
    description: 'a long line cut to 200 chars',
    stderr: `${'x'.repeat(260)}\n`,
  },
  {
    description: 'a last line with no newline',
    stderr: 'only line, no newline',
  },
  {
    description: 'an empty stderr',
    stderr: '',
  },
];

describe('git.pull.watch token fault cause', () => {
  CAUSE_CASES.forEach((thisCase, index) =>
    given(`[case${index + 1}] ${thisCase.description}`, () => {
      when('[t0] both cause reads run', () => {
        then('the builtin read names the cause the pipe chain names', () => {
          const dir = genTempDir({ slug: 'watch-token-cause', git: false });
          const file = path.join(dir, 'stderr.txt');
          fs.writeFileSync(file, thisCase.stderr);
          const result = spawnSync(
            '/bin/bash',
            [
              '-c',
              [
                `source "${path.join(SKILL_DIR, 'git.pull.watch.operations.sh')}"`,
                `source "${path.join(SKILL_DIR, 'git.pull.watch.token.sh')}"`,
                `chain="$(as_watch_fault_cause <"${file}")"`,
                `set_watch_fault_cause_of_file "${file}"`,
                `printf '%s\\n%s\\n' "$chain" "$WATCH_FAULT_CAUSE"`,
              ].join('\n'),
            ],
            { encoding: 'utf-8' },
          );
          const [chain, builtin] = (result.stdout ?? '').split('\n');
          expect(builtin).toEqual(chain);
        });
      });
    }),
  );
});
