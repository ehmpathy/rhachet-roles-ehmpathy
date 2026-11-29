import { spawnSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';

import { genTempDir, given, then, useBeforeAll, useThen, when } from 'test-fns';

import { genTestDir } from './.test/invokeHook';

/**
 * .what = acceptance tests for `rhx git.repo.chmod`, run via rhachet against the linked role
 * .why = raw chmod is denied (vision case=8), so this verb is the one paved way to set an
 *        exec bit. the crew calls it by name, through rhachet; the integration suite runs the
 *        shell entrypoint direct, so only this file proves rhachet finds the verb, plans by
 *        default, applies on demand, and refuses a path outside the repo, at this seam. the
 *        raw chmod refusal is proven in pretooluse.check-permissions.acceptance.test.ts
 */

/**
 * .what = run the verb the way a crew does: through rhachet, by skill name
 */
const runViaRhachet = (input: {
  dir: string;
  args: string[];
}): { stdout: string; stderr: string; code: number } => {
  const result = spawnSync(
    'npx',
    ['rhachet', 'run', '--skill', 'git.repo.chmod', ...input.args],
    {
      cwd: input.dir,
      encoding: 'utf-8', // node api param name
      stdio: ['pipe', 'pipe', 'pipe'],
      timeout: 120_000,
    },
  );
  return {
    stdout: result.stdout ?? '',
    stderr: result.stderr ?? '',
    code: result.status ?? 1,
  };
};

const modeOf = (input: { file: string }): number =>
  fs.statSync(input.file).mode & 0o7777;

describe('git.repo.chmod, via rhachet', () => {
  given('[case1] a repo with the mechanic role linked and one repo-local skill', () => {
    const scene = useBeforeAll(async () => {
      const dir = fs.realpathSync(
        await genTestDir({ slug: 'git-repo-chmod-acceptance' }),
      );
      const skillRel = '.agent/repo=.this/role=any/skills/reef.tide.sh';
      const skill = path.join(dir, skillRel);
      fs.mkdirSync(path.dirname(skill), { recursive: true });
      fs.writeFileSync(skill, '#!/usr/bin/env bash\necho tide\n', {
        mode: 0o644,
      });
      const outside = path.join(
        fs.realpathSync(genTempDir({ slug: 'git-repo-chmod-acceptance-far' })),
        'far.sh',
      );
      fs.writeFileSync(outside, 'echo far\n', { mode: 0o644 });
      return { dir, skillRel, skill, outside };
    });
    const asMasked = (text: string): string =>
      text
        .split(scene.dir)
        .join('<repo>')
        .split(path.dirname(scene.outside))
        .join('<outside>');

    when('[t0] the crew plans the exec bit on its skill', () => {
      const result = useThen('the verb runs', async () =>
        runViaRhachet({
          dir: scene.dir,
          args: ['--path', scene.skillRel, '--exec', 'on'],
        }),
      );
      then('it plans: names the mode now and after, and changes naught', () => {
        expect(result.code).toBe(0);
        expect(result.stdout).toContain('644');
        expect(result.stdout).toContain('755');
        expect(result.stdout).toContain('plan only');
        expect(modeOf({ file: scene.skill })).toBe(0o644);
        expect(asMasked(result.stdout)).toMatchSnapshot();
      });
    });

    when('[t1] the crew applies the exec bit', () => {
      const result = useThen('the verb runs', async () =>
        runViaRhachet({
          dir: scene.dir,
          args: ['--path', scene.skillRel, '--exec', 'on', '--mode', 'apply'],
        }),
      );
      then('it sets the bit and reads it back', () => {
        expect(result.code).toBe(0);
        expect(result.stdout).toContain('read back: 755');
        expect(modeOf({ file: scene.skill })).toBe(0o755);
        expect(asMasked(result.stdout)).toMatchSnapshot();
      });
    });

    when('[t2] the crew names a file outside the repo', () => {
      const result = useThen('the verb runs', async () =>
        runViaRhachet({
          dir: scene.dir,
          args: ['--path', scene.outside, '--exec', 'on', '--mode', 'apply'],
        }),
      );
      then('it refuses, exit 2, and leaves the file as is', () => {
        expect(result.code).toBe(2);
        expect(result.stdout).toContain('outside');
        expect(modeOf({ file: scene.outside })).toBe(0o644);
        expect(asMasked(result.stdout)).toMatchSnapshot();
      });
    });
  });
});
