import { spawnSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import { genTempDir, given, then, useBeforeAll, when } from 'test-fns';

import type { HookRun } from '@src/.test/asDispatched';

/**
 * .what = parity of forbid-shouted-readme with its fast head on and off
 * .why  = the head permits a clean Write, Edit, or Read with no fork, and this gate runs on
 *         every one of them; a parity miss would admit a shouted README.md or refuse a clean
 *         path. each payload runs with the head off (the body alone, as before) and on; exit,
 *         stdout, and stderr must match byte for byte
 * .note = the one input the head reads apart from the body is named in [case2], asserted
 *         as it is, so a change to it is a red test, never a drift
 */
const HOOK = path.join(__dirname, 'pretooluse.forbid-shouted-readme.sh');

// a payload of the shape claude code sends
const asPayload = (input: {
  tool: string;
  toolInput: Record<string, unknown>;
}): string =>
  JSON.stringify({
    session_id: 's1',
    hook_event_name: 'PreToolUse',
    tool_name: input.tool,
    tool_input: input.toolInput,
    tool_use_id: 'u1',
  });

const CASES: { title: string; stdin: string }[] = [
  // clean: the head permits
  {
    title: 'a Read of a source file',
    stdin: asPayload({ tool: 'Read', toolInput: { file_path: 'src/wave.ts' } }),
  },
  {
    title: 'a Write of a lowercase readme.md',
    stdin: asPayload({
      tool: 'Write',
      toolInput: { file_path: 'docs/readme.md', content: '# surf' },
    }),
  },
  {
    title: 'an Edit of an absolute path with an escaped slash in its text',
    stdin: asPayload({
      tool: 'Edit',
      toolInput: {
        file_path: '/reef/src/tide.ts',
        old_string: 'a/b',
        new_string: 'c\\/d',
      },
    }),
  },
  {
    title: 'a Read of a file named READMEX.md',
    stdin: asPayload({ tool: 'Read', toolInput: { file_path: 'READMEX.md' } }),
  },
  {
    title: 'a payload with no file_path',
    stdin: asPayload({ tool: 'Read', toolInput: {} }),
  },
  {
    title: 'a payload with the end newline claude code may add',
    stdin: `${asPayload({ tool: 'Read', toolInput: { file_path: 'src/wave.ts' } })}\n`,
  },
  // doubt: the body judges
  {
    title: 'a Write of a root README.md',
    stdin: asPayload({
      tool: 'Write',
      toolInput: { file_path: 'README.md', content: '# surf' },
    }),
  },
  {
    title: 'a Read of a nested README.md',
    stdin: asPayload({
      tool: 'Read',
      toolInput: { file_path: 'src/reef/README.md' },
    }),
  },
  {
    title: 'an Edit of a README.md with an end slash',
    stdin: asPayload({
      tool: 'Edit',
      toolInput: {
        file_path: 'reef/README.md/',
        old_string: 'a',
        new_string: 'b',
      },
    }),
  },
  {
    title: 'a Read of a vendored README.md',
    stdin: asPayload({
      tool: 'Read',
      toolInput: { file_path: 'node_modules/wave/README.md' },
    }),
  },
  {
    title: 'a Read of a README.md under .git',
    stdin: asPayload({
      tool: 'Read',
      toolInput: { file_path: '.git/README.md' },
    }),
  },
  {
    title: 'a Write whose content names README.md, at a clean path',
    stdin: asPayload({
      tool: 'Write',
      toolInput: { file_path: 'docs/surf.md', content: 'see README.md' },
    }),
  },
  {
    title: 'a file_path that spells README.md by a unicode escape',
    stdin: '{"tool_name":"Read","tool_input":{"file_path":"READ\\u004dE.md"}}',
  },
  {
    title: 'a unicode escape in a clean path',
    stdin: '{"tool_name":"Read","tool_input":{"file_path":"src/\\u00e9.ts"}}',
  },
  {
    title: 'a Bash call that names README.md',
    stdin: asPayload({ tool: 'Bash', toolInput: { command: 'cat README.md' } }),
  },
  { title: 'text that is no object', stdin: '"tool_name"' },
  { title: 'invalid json, cut short', stdin: '{"tool_name":"Read",' },
  { title: 'newlines alone', stdin: '\n\n' },
  { title: 'empty stdin', stdin: '' },
];

describe('pretooluse.forbid-shouted-readme.sh · fast head', () => {
  const scene = useBeforeAll(async () => {
    const tempDir = genTempDir({ slug: 'forbid-shouted-readme-head' });
    const runOne = (input: {
      stdin: string;
      head: 'on' | 'off';
      env?: Record<string, string>;
      bash?: string;
    }): HookRun => {
      const result = spawnSync(input.bash ?? 'bash', [HOOK], {
        cwd: tempDir,
        input: input.stdin,
        encoding: 'utf-8',
        env: {
          ...(input.env ?? process.env),
          MECHANIC_HOOK_FAST_HEAD: input.head,
        },
      });
      return {
        code: result.status ?? 1,
        stdout: result.stdout ?? '',
        stderr: result.stderr ?? '',
      };
    };
    return { runOne, tempDir };
  });

  given('[case1] each payload, with the head off and on', () => {
    CASES.map((thisCase, index) =>
      when(`[t${index}] ${thisCase.title}`, () => {
        const result = useBeforeAll(async () => ({
          prior: scene.runOne({ stdin: thisCase.stdin, head: 'off' }),
          head: scene.runOne({ stdin: thisCase.stdin, head: 'on' }),
        }));
        then('the head gives the body verdict byte for byte', () => {
          expect(result.head).toEqual(result.prior);
        });
      }),
    );
  });

  given('[case2] the one input the head reads apart from the body', () => {
    when('[t0] an object-shaped text that is not json', () => {
      const result = useBeforeAll(async () => {
        const stdin = '{wave: calm}';
        return {
          prior: scene.runOne({ stdin, head: 'off' }),
          head: scene.runOne({ stdin, head: 'on' }),
        };
      });
      then('the body permits it with a malfunction line', () => {
        expect(result.prior.code).toEqual(0);
        expect(result.prior.stderr).toContain('could not parse stdin as JSON');
      });
      then('the head permits it in silence', () => {
        expect(result.head).toEqual({ code: 0, stdout: '', stderr: '' });
      });
    });
  });

  given('[case3] a clean Read, with one dir on PATH', () => {
    const scene3 = useBeforeAll(async () => {
      const bash = spawnSync('bash', ['-c', 'command -v bash'], {
        encoding: 'utf-8',
      }).stdout.trim();
      const stdin = asPayload({
        tool: 'Read',
        toolInput: { file_path: 'src/wave.ts' },
      });
      const runWithBin = (input: { binDir: string; head: 'on' | 'off' }) => {
        fs.mkdirSync(input.binDir, { recursive: true });
        return scene.runOne({
          stdin,
          head: input.head,
          env: { HOME: scene.tempDir, PATH: input.binDir },
          bash,
        });
      };
      return { runWithBin };
    });

    when('[t0] no jq on PATH', () => {
      const result = useBeforeAll(async () => {
        const binDir = path.join(scene.tempDir, 'empty-bin');
        return {
          prior: scene3.runWithBin({ binDir, head: 'off' }),
          head: scene3.runWithBin({ binDir, head: 'on' }),
        };
      });
      then('the body blocks it loud: it needs jq for every call', () => {
        expect(result.prior.code).toEqual(2);
        expect(result.prior.stderr).toContain('requires jq');
      });
      then('the head gives the body verdict byte for byte', () => {
        expect(result.head).toEqual(result.prior);
      });
    });

    when('[t1] a jq stub as the one program on PATH', () => {
      const result = useBeforeAll(async () => {
        // .mock = jq, a stub that marks a file and fails
        // .why  = the claim is that the fast head starts no process; only a marker can prove a non-call
        // .real = [t0] and every other case in this suite run the real jq
        const binDir = path.join(scene.tempDir, 'stub-bin');
        const marker = path.join(scene.tempDir, 'jq.ran');
        fs.mkdirSync(binDir, { recursive: true });
        fs.writeFileSync(
          path.join(binDir, 'jq'),
          `#!/bin/sh\n: > '${marker}'\nexit 1\n`,
          { mode: 0o755 },
        );
        const run = scene3.runWithBin({ binDir, head: 'on' });
        return { run, jqRan: fs.existsSync(marker) };
      });
      then(
        'the head permits it in silence: the proof starts no process',
        () => {
          expect(result.run).toEqual({ code: 0, stdout: '', stderr: '' });
          expect(result.jqRan).toEqual(false);
        },
      );
    });
  });
});
