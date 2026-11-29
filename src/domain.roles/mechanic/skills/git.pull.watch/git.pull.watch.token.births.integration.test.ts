import { spawnSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import { genTempDir, given, then, useThen, when } from 'test-fns';

/**
 * .what = the births of one keyrack token read: the tools it starts beyond keyrack itself
 * .why  = the daemon reads its token at a due read with no token held; each tool a read
 *         starts beside keyrack (mktemp, rm, a jq pair, the cat/grep/sed/cut cause chain)
 *         is a process birth with no work to show for it (S4, the births cut)
 * .mock = rhachet, a stub at the repo root's node_modules/.bin that prints one keyrack
 *         reply and one stderr line; each counted tool is a shim on PATH that logs its
 *         name, then runs the real tool
 * .why  = a process count needs every tool on PATH to report itself; the real keyrack
 *         read is proven in git.pull.watch.rhachet.real.integration.test.ts
 */
const SKILL_DIR = __dirname;
const TOOLS_COUNTED = [
  'mktemp',
  'rm',
  'jq',
  'cat',
  'grep',
  'sed',
  'cut',
  'tail',
  'awk',
  'sleep',
];

/**
 * .what = a scene: a repo root with a stub rhachet, a key dir, and a shim bin of counted tools
 */
const genScene = (input: {
  slug: string;
  reply: string;
  stderr: string;
}): { root: string; keyDir: string; bin: string; log: string } => {
  const dir = genTempDir({ slug: input.slug, git: false });
  const root = path.join(dir, 'repo');
  const keyDir = path.join(dir, 'key');
  const bin = path.join(dir, 'bin');
  const log = path.join(dir, 'births.log');
  fs.mkdirSync(path.join(root, 'node_modules/.bin'), { recursive: true });
  fs.mkdirSync(keyDir, { recursive: true });
  fs.mkdirSync(bin, { recursive: true });
  fs.writeFileSync(log, '');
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
  TOOLS_COUNTED.forEach((tool) => {
    const real = spawnSync('bash', ['-c', `command -v ${tool}`], {
      encoding: 'utf-8',
    }).stdout.trim();
    const shim = path.join(bin, tool);
    fs.writeFileSync(
      shim,
      `#!/bin/bash\nprintf '%s\\n' ${tool} >>"${log}"\nexec "${real}" "$@"\n`,
    );
    fs.chmodSync(shim, 0o755);
  });
  return { root, keyDir, bin, log };
};

/**
 * .what = one get_watch_token read under the scene; the token state and the births it logged
 */
const runRead = (scene: {
  root: string;
  keyDir: string;
  bin: string;
  log: string;
}): {
  status: string;
  token: string;
  fault: string;
  births: string[];
} => {
  const result = spawnSync(
    '/bin/bash',
    [
      '-c',
      [
        `source "${path.join(SKILL_DIR, 'git.pull.watch.operations.sh')}"`,
        `source "${path.join(SKILL_DIR, 'git.pull.watch.token.sh')}"`,
        `: >"${scene.log}"`,
        `KEY_DIR="${scene.keyDir}"`,
        `PATH="${scene.bin}:$PATH"`,
        `get_watch_token "${scene.root}"`,
        `PATH="\${PATH#${scene.bin}:}"`,
        `printf '%s\\n%s\\n%s\\n' "$WATCH_TOKEN_STATUS" "$WATCH_TOKEN" "$WATCH_TOKEN_FAULT"`,
      ].join('\n'),
    ],
    { encoding: 'utf-8' },
  );
  const [status = '', token = '', fault = ''] = (result.stdout ?? '').split(
    '\n',
  );
  return {
    status,
    token,
    fault,
    births: fs
      .readFileSync(scene.log, 'utf-8')
      .split('\n')
      .filter((name) => name.length > 0),
  };
};

describe('git.pull.watch token births', () => {
  given(
    '[case1] the daemon reads a granted token, keyrack says a line on stderr',
    () => {
      when('[t0] get_watch_token runs under the daemon key dir', () => {
        const result = useThen('the read runs', async () =>
          runRead(
            genScene({
              slug: 'watch-token-births-granted',
              reply: JSON.stringify({
                status: 'granted',
                grant: { key: { secret: 'ghs_test_seaturtle' } },
              }),
              stderr: '🔐 keyrack: a note from the read',
            }),
          ),
        );
        then('the grant reads as before', () => {
          expect(result.status).toEqual('granted');
          expect(result.token).toEqual('ghs_test_seaturtle');
        });
        then('the read starts one jq and no other counted tool', () => {
          expect(result.births).toEqual(['jq']);
        });
      });
    },
  );

  given(
    '[case2] keyrack refuses with an error line under a tree trailer',
    () => {
      when('[t0] get_watch_token runs under the daemon key dir', () => {
        const result = useThen('the read runs', async () =>
          runRead(
            genScene({
              slug: 'watch-token-births-locked',
              reply: JSON.stringify({ status: 'locked' }),
              stderr: [
                '🔐 keyrack',
                '   ├─ ✋ ConstraintError: the key is locked',
                '   └─ ran: keyrack get',
              ].join('\n'),
            }),
          ),
        );
        then('the status and its cause read as before', () => {
          expect(result.status).toEqual('locked');
          expect(result.token).toEqual('');
          expect(result.fault).toEqual('ConstraintError: the key is locked');
        });
        then('the read starts one jq and no other counted tool', () => {
          expect(result.births).toEqual(['jq']);
        });
      });
    },
  );

  given('[case3] a watch record names no repo root', () => {
    when('[t0] get_watch_token runs with an empty root', () => {
      const result = useThen('the read runs', async () => {
        const scene = genScene({
          slug: 'watch-token-births-rootless',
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
