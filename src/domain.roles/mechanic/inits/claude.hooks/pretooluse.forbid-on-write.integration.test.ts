import { spawnSync } from 'child_process';
import { createHash } from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import { genTempDir, given, then, useBeforeAll, useThen, when } from 'test-fns';

import {
  asDispatched,
  asMergedVerdict,
  type HookRun,
} from '@src/.test/asDispatched';

/**
 * .what = parity of pretooluse.forbid-on-write with the three write checks it replaced
 * .why  = the merge drops two registrations, narrows a third, and adds a fast path; a parity
 *         miss would admit or refuse wrongly on every Write and Edit. each payload runs through
 *         the prior set (gerunds, blocklist, tmp-writes, each alone, merged as hooks.dispatch
 *         merges separate rules) and through the merged hook, cold and warm; exit, stdout, and
 *         stderr must match
 * .note = the oracle merge (asDispatched) is the dispatcher's documented rule, written apart
 *         from the hook's own merge
 * .note = banned words in the payloads are built from parts, so this file passes the very
 *         gates it tests
 */
const HOOKS_DIR = __dirname;
const SANDBOX_FILES = [
  'pretooluse.forbid-on-write.sh',
  '_absorbed.chain.lib.sh',
  'pretooluse.forbid-terms.gerunds.sh',
  'pretooluse.forbid-terms.blocklist.sh',
  'pretooluse.forbid-tmp-writes.sh',
  '_hardnudge.lib.sh',
  'terms.blocklist.jsonc',
  'terms.gerunds.allowlist.jsonc',
];
const ABSORBED = [
  'pretooluse.forbid-terms.gerunds.sh',
  'pretooluse.forbid-terms.blocklist.sh',
  'pretooluse.forbid-tmp-writes.sh',
];

// the words the gates refuse, from parts
const ING = 'i' + 'ng';
const GERUND = 'process' + ING;
const BANNED = 'r' + 'ow';

// a payload of the shape claude code sends, with the extra keys it carries
const asWrite = (input: { filePath?: string; content: string }): string =>
  JSON.stringify({
    session_id: 's1',
    hook_event_name: 'PreToolUse',
    tool_name: 'Write',
    tool_input: {
      file_path: input.filePath ?? '/home/surf/reef/notes.md',
      content: input.content,
    },
    tool_use_id: 'u1',
  });
const asEdit = (input: {
  filePath?: string;
  oldString: string;
  newString?: string;
}): string =>
  JSON.stringify({
    session_id: 's1',
    tool_name: 'Edit',
    tool_input: {
      file_path: input.filePath ?? '/home/surf/reef/wave.ts',
      old_string: input.oldString,
      ...(input.newString === undefined ? {} : { new_string: input.newString }),
      replace_all: false,
    },
  });

const CASES: { title: string; stdin: string; clean?: true }[] = [
  // clean: the fast path
  {
    title: 'code with the allowlisted word, alone and in camel case',
    stdin: asWrite({
      content:
        'const wave: string = "hi";\nexport const getString = () => wave;\n',
    }),
    clean: true,
  },
  {
    title: 'prose with no term and no gerund',
    stdin: asWrite({ content: 'the turtle surfs the reef at dawn.' }),
    clean: true,
  },
  {
    title: 'escapes the proof decodes',
    stdin: asWrite({ content: 'a "quoted" \\ wave\tand /a/b\n\n' }),
    clean: true,
  },
  {
    title: 'raw unicode, no gerund, no term',
    stdin: asWrite({ content: 'surf 🌊 é ñ 🐢' }),
    clean: true,
  },
  {
    title:
      'an edit whose old text has a banned term (only the new text is scanned)',
    stdin: asEdit({ oldString: `the ${BANNED}`, newString: 'the wave' }),
    clean: true,
  },
  {
    title: 'an edit with no new text',
    stdin: asEdit({ oldString: 'x' }),
    clean: true,
  },
  {
    title: 'an empty write',
    stdin: asWrite({ content: '' }),
    clean: true,
  },
  {
    title: 'a path that only starts with /tmp',
    stdin: asWrite({ filePath: '/tmpx/a.md', content: 'calm' }),
    clean: true,
  },
  // the three absorbed checks: doubt, the chain
  { title: 'a gerund', stdin: asWrite({ content: `the ${GERUND} step` }) },
  {
    title: 'a gerund inside a camel identifier',
    stdin: asWrite({ content: `const parse${ING}Result = 1;` }),
  },
  {
    title: 'a word that ends in the allowlisted word',
    stdin: asWrite({ content: `const sub${'str' + ING} = 1;` }),
  },
  {
    title: 'a banned whole word',
    stdin: asWrite({ content: `one ${BANNED} here` }),
  },
  {
    title: 'a banned word as a camel segment',
    stdin: asWrite({ content: `const get${'R' + 'ow'}Count = 1;` }),
  },
  {
    title: 'a banned word in upper case',
    stdin: asWrite({ content: `${BANNED.toUpperCase()}S` }),
  },
  {
    title: 'a needle inside an innocent word',
    stdin: asWrite({ content: `an ar${BANNED} flies; throwError()` }),
  },
  {
    title: 'a char whose case lands in ascii',
    stdin: asWrite({ content: 'the K scale, a long ſ, and İ' }),
  },
  {
    title: 'a write to /tmp',
    stdin: asWrite({ filePath: '/tmp/a.md', content: 'calm' }),
  },
  {
    title: 'a write to /tmp itself',
    stdin: asWrite({ filePath: '/tmp', content: 'calm' }),
  },
  {
    title: 'an edit to /tmp with a gerund and a banned term',
    stdin: asEdit({
      filePath: '/tmp/x.ts',
      oldString: 'a',
      newString: `${GERUND} the ${BANNED}`,
    }),
  },
  {
    title: 'a gerund beside a non-ascii byte',
    stdin: asWrite({ content: `é${'str' + ING}` }),
  },
  // shapes the proof does not read: doubt, the chain
  {
    title: 'a unicode escape',
    stdin:
      '{"tool_name":"Write","tool_input":{"file_path":"/a.md","content":"caf\\u00e9"}}',
  },
  {
    title: 'a second content key',
    stdin:
      '{"tool_name":"Write","tool_input":{"file_path":"/a.md","content":"calm","content":"' +
      BANNED +
      '"}}',
  },
  {
    title: 'a nested object in tool_input',
    stdin: JSON.stringify({
      tool_name: 'Write',
      tool_input: { file_path: '/a.md', content: 'calm', meta: { x: 1 } },
    }),
  },
  {
    title: 'a payload with whitespace between tokens',
    stdin:
      '{ "tool_name": "Write", "tool_input": { "file_path": "/a.md", "content": "calm" } }',
  },
  {
    title: 'a content that is not text',
    stdin:
      '{"tool_name":"Write","tool_input":{"file_path":"/a.md","content":5}}',
  },
  {
    title: 'a tool this hook does not gate',
    stdin: '{"tool_name":"Read","tool_input":{"file_path":"/tmp/a.md"}}',
  },
  { title: 'invalid json', stdin: '{"tool_name":"Write",' },
  { title: 'empty stdin', stdin: '' },
];

/**
 * .what = a sandbox: the merged hook, the three checks, their libs and lists, and a cwd
 *         with a .claude dir for the nudge records and the term cache
 */
const genSandbox = (input: {
  slug: string;
  blocklist?: string | null;
  allowlist?: string;
}): {
  hooksDir: string;
  sceneDir: string;
  runOne: (input: { hook: string; stdin: string }) => HookRun;
  dropCache: () => void;
} => {
  const root = genTempDir({ slug: input.slug });
  const hooksDir = path.join(root, 'hooks');
  const sceneDir = path.join(root, 'scene');
  fs.mkdirSync(hooksDir, { recursive: true });
  fs.mkdirSync(path.join(sceneDir, '.claude'), { recursive: true });
  SANDBOX_FILES.map((name) =>
    fs.copyFileSync(path.join(HOOKS_DIR, name), path.join(hooksDir, name)),
  );
  if (input.blocklist === null)
    fs.rmSync(path.join(hooksDir, 'terms.blocklist.jsonc'));
  if (typeof input.blocklist === 'string')
    fs.writeFileSync(
      path.join(hooksDir, 'terms.blocklist.jsonc'),
      input.blocklist,
    );
  if (input.allowlist !== undefined)
    fs.writeFileSync(
      path.join(hooksDir, 'terms.gerunds.allowlist.jsonc'),
      input.allowlist,
    );
  const cacheDir = path.join(sceneDir, '.agent', '.cache');
  const { CLAUDE_CONFIG_DIR: _configDir, ...envRest } = process.env;
  // one hook run; each starts with no nudge record, so no run reads as a retry
  const runOne = (run: { hook: string; stdin: string }): HookRun => {
    ['terms.gerunds', 'terms.blocklist'].map((name) =>
      fs.rmSync(path.join(sceneDir, '.claude', `${name}.nudges.local.json`), {
        force: true,
      }),
    );
    const result = spawnSync('bash', [path.join(hooksDir, run.hook)], {
      cwd: sceneDir,
      input: run.stdin,
      encoding: 'utf-8',
      env: { ...envRest, HOME: sceneDir },
    });
    return {
      code: result.status ?? 1,
      stdout: result.stdout ?? '',
      stderr: result.stderr ?? '',
    };
  };
  const dropCache = () => fs.rmSync(cacheDir, { recursive: true, force: true });
  return { hooksDir, sceneDir, runOne, dropCache };
};

/**
 * .what = the prior verdict, the merged hook cold, and the merged hook warm, for one payload
 */
const asVerdicts = (input: {
  scene: ReturnType<typeof genSandbox>;
  stdin: string;
}): { prior: HookRun; cold: HookRun; warm: HookRun } => {
  const prior = asMergedVerdict(
    ABSORBED.map((hook) => input.scene.runOne({ hook, stdin: input.stdin })),
  );
  input.scene.dropCache();
  const cold = input.scene.runOne({
    hook: 'pretooluse.forbid-on-write.sh',
    stdin: input.stdin,
  });
  const warm = input.scene.runOne({
    hook: 'pretooluse.forbid-on-write.sh',
    stdin: input.stdin,
  });
  // claude reads what the dispatcher prints, for the merged rule as for the prior set
  return { prior, cold: asDispatched([cold]), warm: asDispatched([warm]) };
};

describe('pretooluse.forbid-on-write.sh', () => {
  given('[case1] the stock term lists', () => {
    const scene = useBeforeAll(async () =>
      genSandbox({ slug: 'forbid-on-write-stock' }),
    );

    CASES.map((thisCase, index) =>
      when(`[t${index}] ${thisCase.title}`, () => {
        const result = useBeforeAll(async () =>
          asVerdicts({ scene, stdin: thisCase.stdin }),
        );
        then(
          'the merged hook, cold, gives the prior verdict byte for byte',
          () => {
            expect(result.cold).toEqual(result.prior);
          },
        );
        then(
          'the merged hook, warm, gives the prior verdict byte for byte',
          () => {
            expect(result.warm).toEqual(result.prior);
          },
        );
        if (thisCase.clean)
          then(
            'the prior verdict is a silent permit, so the fast path is owed',
            () => {
              expect(result.prior).toEqual({ code: 0, stdout: '', stderr: '' });
            },
          );
      }),
    );
  });

  given('[case2] the term lists in shapes the proof does not read', () => {
    const VARIANTS: {
      title: string;
      blocklist?: string | null;
      allowlist?: string;
    }[] = [
      { title: 'no blocklist file', blocklist: null },
      { title: 'a malformed blocklist', blocklist: '{ "terms": [ ' },
      {
        title: 'a blocklist term with a regex the proof does not read',
        blocklist: JSON.stringify({
          terms: [{ term: 'sur.', why: 'w', alt: ['a'] }],
        }),
      },
      {
        title: 'a blocklist with an empty term',
        blocklist: JSON.stringify({
          terms: [{ term: '' }, { term: 'reef', why: 'w', alt: ['a'] }],
        }),
      },
      { title: 'a malformed allowlist', allowlist: '{ "primitives": [ ' },
    ];
    const PAYLOADS = [
      asWrite({ content: 'calm water' }),
      asWrite({ content: 'surf the reef' }),
      asWrite({ content: `a ${'str' + ING} and a ${GERUND}` }),
      asWrite({ content: 'const wave: string = 1;' }),
    ];
    VARIANTS.map((variant, variantIndex) =>
      when(`[t${variantIndex}] ${variant.title}`, () => {
        const results = useBeforeAll(async () => {
          const scene = genSandbox({
            slug: 'forbid-on-write-variant',
            blocklist: variant.blocklist,
            allowlist: variant.allowlist,
          });
          return { all: PAYLOADS.map((stdin) => asVerdicts({ scene, stdin })) };
        });
        then('every payload gets the prior verdict, cold and warm', () => {
          expect(results.all.map((each) => each.cold)).toEqual(
            results.all.map((each) => each.prior),
          );
          expect(results.all.map((each) => each.warm)).toEqual(
            results.all.map((each) => each.prior),
          );
        });
      }),
    );
  });

  given('[case3] a term list that changes after the cache is warm', () => {
    when('[t0] a term the text contains joins the blocklist', () => {
      const result = useBeforeAll(async () => {
        const scene = genSandbox({ slug: 'forbid-on-write-stale' });
        const stdin = asWrite({ content: 'the reef is calm' });
        const before = scene.runOne({
          hook: 'pretooluse.forbid-on-write.sh',
          stdin,
        });
        const listPath = path.join(scene.hooksDir, 'terms.blocklist.jsonc');
        const list = JSON.parse(
          fs.readFileSync(listPath, 'utf-8').replace(/^\s*\/\/.*$/gm, ''),
        ) as { terms: unknown[] };
        fs.writeFileSync(
          listPath,
          JSON.stringify({
            terms: [...list.terms, { term: 'reef', why: 'w', alt: ['a'] }],
          }),
        );
        // a later mtime than the cache, even on a coarse clock
        const later = new Date(Date.now() + 5000);
        fs.utimesSync(listPath, later, later);
        const after = scene.runOne({
          hook: 'pretooluse.forbid-on-write.sh',
          stdin,
        });
        return { before, after };
      });
      then('the write passes before the change', () => {
        expect(result.before.code).toEqual(0);
      });
      then('the write blocks after it, as the stock blocklist would', () => {
        expect(result.after.code).toEqual(2);
        expect(result.after.stderr).toContain('reef');
      });
    });
  });

  given('[case4] a warm cache and a clean write', () => {
    // one warm scene; each run sees a PATH of one dir, so any program the hook starts must be found there
    const scene = useBeforeAll(async () => {
      const sandbox = genSandbox({ slug: 'forbid-on-write-nopath' });
      const stdin = asWrite({ content: 'const wave: string = "calm";' });
      sandbox.runOne({ hook: 'pretooluse.forbid-on-write.sh', stdin });
      const bash = spawnSync('bash', ['-c', 'command -v bash'], {
        encoding: 'utf-8',
      }).stdout.trim();
      const runWithBin = (input: { binDir: string }) => {
        fs.mkdirSync(input.binDir, { recursive: true });
        const run = spawnSync(
          bash,
          [path.join(sandbox.hooksDir, 'pretooluse.forbid-on-write.sh')],
          {
            cwd: sandbox.sceneDir,
            input: stdin,
            encoding: 'utf-8',
            env: { HOME: sandbox.sceneDir, PATH: input.binDir },
          },
        );
        return { code: run.status, stdout: run.stdout, stderr: run.stderr };
      };
      return { sandbox, runWithBin };
    });

    when('[t0] the hook runs with a jq stub as the one program on PATH', () => {
      const result = useBeforeAll(async () => {
        // .mock = jq, a stub that marks a file and fails
        // .why  = the claim is that the fast head starts no process; only a marker can prove a non-call
        // .real = every other case in this suite runs the real jq
        const binDir = path.join(scene.sandbox.sceneDir, 'stub-bin');
        const marker = path.join(scene.sandbox.sceneDir, 'jq.ran');
        fs.mkdirSync(binDir, { recursive: true });
        fs.writeFileSync(
          path.join(binDir, 'jq'),
          `#!/bin/sh\n: > '${marker}'\nexit 1\n`,
          { mode: 0o755 },
        );
        const run = scene.runWithBin({ binDir });
        return { run, jqRan: fs.existsSync(marker) };
      });
      then('it permits in silence: the proof starts no process', () => {
        expect(result.run).toEqual({ code: 0, stdout: '', stderr: '' });
        expect(result.jqRan).toEqual(false);
      });
    });

    when('[t1] the hook runs with every program on PATH but jq', () => {
      const result = useBeforeAll(async () => {
        // link each program of the host PATH, first match wins, except jq: bash and the
        // core utils stay, so a refusal names the absent jq and never an absent shell
        const binDir = path.join(scene.sandbox.sceneDir, 'nojq-bin');
        fs.mkdirSync(binDir, { recursive: true });
        const namesLinked = new Set<string>(['jq']);
        (process.env.PATH ?? '')
          .split(':')
          .filter((dir) => dir && fs.existsSync(dir))
          .forEach((dir) =>
            fs.readdirSync(dir).forEach((name) => {
              if (namesLinked.has(name)) return;
              namesLinked.add(name);
              fs.symlinkSync(path.join(dir, name), path.join(binDir, name));
            }),
          );
        return scene.runWithBin({ binDir });
      });
      then('it blocks, and the refusal names the absent jq', () => {
        expect(result.code).toEqual(2);
        expect(result.stderr).toContain(
          'PreToolUse hook requires jq, which was not found on PATH',
        );
        // the chain forwards a blocked check's stderr alone (_absorbed.chain.lib.sh)
        expect(result.stderr).toMatchSnapshot();
      });
    });
  });

  given('[case5] a sandbox whose chain lib is absent', () => {
    when('[t0] a write the head cannot prove clean reaches the chain', () => {
      const result = useBeforeAll(async () => {
        const scene = genSandbox({ slug: 'forbid-on-write-nolib' });
        fs.rmSync(path.join(scene.hooksDir, '_absorbed.chain.lib.sh'));
        const run = scene.runOne({
          hook: 'pretooluse.forbid-on-write.sh',
          stdin: asWrite({ content: `a ${GERUND} reef` }),
        });
        return { ...run, hooksDir: scene.hooksDir };
      });
      then('it blocks, exit 2, with one malfunction on both streams', () => {
        expect(result.code).toEqual(2);
        expect(result.stdout).toContain(
          '💥 MalfunctionError: forbid-on-write could not load',
        );
        expect(result.stderr).toEqual(result.stdout);
      });
      then('the malfunction render matches snapshot', () => {
        expect(
          result.stdout.split(result.hooksDir).join('<hooks>'),
        ).toMatchSnapshot();
      });
    });
  });

  given(
    '[case6] a sandbox whose blocklist file reads empty (a file cut mid-write)',
    () => {
      when('[t0] a write with no gerund reaches the head', () => {
        const result = useBeforeAll(async () => {
          const scene = genSandbox({ slug: 'forbid-on-write-emptylist' });
          fs.writeFileSync(
            path.join(scene.hooksDir, 'terms.blocklist.jsonc'),
            '',
          );
          // no chain lib: a head that doubts reaches it and blocks; a head that trusts the empty
          // read permits in silence
          fs.rmSync(path.join(scene.hooksDir, '_absorbed.chain.lib.sh'));
          return scene.runOne({
            hook: 'pretooluse.forbid-on-write.sh',
            stdin: asWrite({ content: 'a calm reef' }),
          });
        });
        then(
          'the head doubts the empty read, never proves the write clean',
          () => {
            expect(result.code).toEqual(2);
            expect(result.stdout).toContain(
              '💥 MalfunctionError: forbid-on-write could not load',
            );
          },
        );
      });
    },
  );

  given('[case7] the three absorbed hooks the head mirrors by hand', () => {
    // .note = fast_is_write_clean restates the scan grammar of each of these three (the gerund
    //         split, the term shapes, the tmp gate and the fields it reads); a pin per file means
    //         a hook edit cannot land while the head's twin goes stale. the term lists are data the
    //         head reads at run time, so they stay unpinned.
    //         on red: confirm fast_is_write_clean still covers each refusal, then re-pin
    when('[t0] each absorbed hook is read and hashed', () => {
      const pins = useThen('each file is hashed', async () => {
        const pinOf = (name: string): string =>
          createHash('sha256')
            .update(fs.readFileSync(path.join(HOOKS_DIR, name)))
            .digest('hex');
        return {
          'pretooluse.forbid-terms.gerunds.sh': pinOf(
            'pretooluse.forbid-terms.gerunds.sh',
          ),
          'pretooluse.forbid-terms.blocklist.sh': pinOf(
            'pretooluse.forbid-terms.blocklist.sh',
          ),
          'pretooluse.forbid-tmp-writes.sh': pinOf(
            'pretooluse.forbid-tmp-writes.sh',
          ),
        };
      });
      then(
        'each file still has the content fast_is_write_clean was checked against',
        () => {
          expect({ ...pins }).toEqual({
            'pretooluse.forbid-terms.gerunds.sh':
              'f3916f9c53deed44b1607d361286189c9fbfbc3981f4185a4337036805687ada',
            'pretooluse.forbid-terms.blocklist.sh':
              'f3c02b7a5026845c5096d7b77facedf130a05f1b84d28ba93e8c1db30a5e47a3',
            'pretooluse.forbid-tmp-writes.sh':
              'f209b565a9a83cdcc5e1173415341f88ab98ffc1bad441f23f4c47bb8637bbfb',
          });
        },
      );
    });
  });
});
