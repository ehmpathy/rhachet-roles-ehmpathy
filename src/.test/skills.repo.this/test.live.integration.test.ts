import { spawnSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import { genTempDir, given, then, useThen, when } from 'test-fns';

/**
 * .what = the test.live skill: --help, each refusal, and the handoff to git.repo.test
 * .why  = a live tier runs only when TEST_LIVE names it; the skill must set the flag, pass each
 *         --scope through as given, and refuse a call that names no mechanism or no suite
 * .mock = rhachet, a recorder at the temp repo's node_modules/.bin, for the handoff case alone
 * .why  = the real handoff runs the whole integration suite of this repo, minutes per call; the
 *         claim is only what the skill hands over (the flag, the verb, the scopes)
 * .real = the verification yield runs `rhx test.live` for real against the live github suites
 */
const SKILL = path.join(
  __dirname,
  '../../../.agent/repo=.this/role=any/skills/test.live.sh',
);

const run = (input: { args: string[]; cwd?: string }) => {
  const result = spawnSync('bash', [SKILL, ...input.args], {
    cwd: input.cwd ?? process.cwd(),
    encoding: 'utf-8', // node api param name
  });
  return {
    code: result.status ?? 1,
    stdout: result.stdout ?? '',
    stderr: result.stderr ?? '',
  };
};

describe('test.live.sh', () => {
  given('[case1] a call for usage', () => {
    when('[t0] --help', () => {
      then('it prints usage, flags, and a paved example, exit 0', () => {
        const res = run({ args: ['--help'] });
        expect(res.code).toEqual(0);
        expect(res.stdout).toContain('rhx test.live --mechanism github --scope path://<suite>');
        expect(res.stdout).toContain('--mechanism (required)');
        expect(res.stdout).toContain('--scope (required, repeats)');
        expect(res.stdout).toMatchSnapshot();
      });
    });
  });

  given('[case2] a call the skill must refuse', () => {
    const REFUSALS = [
      { title: 'no --mechanism', args: ['--scope', 'path://reef'], says: '--mechanism is required' },
      {
        title: 'a mechanism no suite gates on',
        args: ['--mechanism', 'tide', '--scope', 'path://reef'],
        says: '--mechanism must be github; given: tide',
      },
      { title: 'no --scope', args: ['--mechanism', 'github'], says: '--scope is required' },
      { title: 'an unknown argument', args: ['--wave', 'big'], says: 'unknown argument: --wave' },
    ];
    REFUSALS.forEach((refusal, index) =>
      when(`[t${index}] ${refusal.title}`, () => {
        then('it refuses on both streams, exit 2, and names the paved call', () => {
          const res = run({ args: refusal.args });
          expect(res.code).toEqual(2);
          expect(res.stdout).toContain(`✋ ConstraintError: ${refusal.says}`);
          expect(res.stdout).toContain(
            '└─ rhx test.live --mechanism github --scope path://git.pull.watch.github.real',
          );
          expect(res.stderr).toEqual(res.stdout);
          expect(res.stdout).toMatchSnapshot();
        });
      }),
    );
  });

  given('[case4] a valid call outside any git repo', () => {
    when('[t0] --mechanism github with a scope', () => {
      then('it refuses on both streams, exit 2, with no raw git fatal', () => {
        const cwd = genTempDir({ slug: 'test-live-outside', git: false });
        const res = run({ cwd, args: ['--mechanism', 'github', '--scope', 'path://reef'] });
        expect(res.code).toEqual(2);
        expect(res.stdout).toContain('✋ ConstraintError: not inside a git repo');
        expect(res.stdout).not.toContain('fatal:');
        expect(res.stderr).toEqual(res.stdout);
        expect(res.stdout).toMatchSnapshot();
      });
    });
  });

  given('[case3] a valid call inside a repo', () => {
    when('[t0] --mechanism github with two scopes', () => {
      const res = useThen('the skill hands off to git.repo.test', () => {
        // a repo whose rhachet records the env flag and the args it was handed
        const cwd = fs.realpathSync(genTempDir({ slug: 'test-live-handoff', git: true }));
        const record = path.join(cwd, 'handoff.txt');
        const binDir = path.join(cwd, 'node_modules', '.bin');
        fs.mkdirSync(binDir, { recursive: true });
        fs.writeFileSync(
          path.join(binDir, 'rhachet'),
          `#!/usr/bin/env bash\nprintf 'TEST_LIVE=%s\\n' "$TEST_LIVE" >'${record}'\nprintf '%s\\n' "$@" >>'${record}'\nexit 0\n`,
          { mode: 0o755 },
        );
        const result = run({
          cwd,
          args: ['--mechanism', 'github', '--scope', 'path://reef', '--scope', 'name://case4'],
        });
        return { ...result, handoff: fs.readFileSync(record, 'utf-8') };
      });

      then('it sets TEST_LIVE to the one mechanism', () => {
        expect(res.handoff.split('\n')[0]).toEqual('TEST_LIVE=github');
      });

      then('it runs git.repo.test integration in apply mode, each scope as given', () => {
        expect(res.handoff.split('\n').slice(1).join(' ')).toEqual(
          'run --skill git.repo.test --what integration --mode apply --scope path://reef --scope name://case4 ',
        );
      });

      then('it exits with the handoff code', () => {
        expect(res.code).toEqual(0);
      });
    });
  });
});
