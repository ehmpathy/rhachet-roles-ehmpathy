import { spawnSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import { given, then, useBeforeAll, when } from 'test-fns';

import { genTestDir } from './.test/invokeHook';

/**
 * .what = acceptance tests for `rhx declapract.upgrade markers`, run via rhachet against the linked role
 * .why  = the route guard shells out to this command; a driver reads its verdict through rhachet,
 *         so the journey (red with a marker, green once fixed) must work at that entry
 */

/**
 * .what = run the skill the way a caller does: through rhachet
 */
const runViaRhachet = (input: {
  dir: string;
  args: string[];
}): { stdout: string; stderr: string; code: number | null } => {
  const result = spawnSync(
    'npx',
    ['rhachet', 'run', '--skill', 'declapract.upgrade', ...input.args],
    {
      cwd: input.dir,
      encoding: 'utf-8', // node api param name
      stdio: ['pipe', 'pipe', 'pipe'],
      timeout: 60_000, // node api param name; a hang guard
    },
  );
  return {
    stdout: result.stdout ?? '',
    stderr: result.stderr ?? '',
    code: result.status,
  };
};

const FILE_WITH_MARKER = [
  'export const getQuote = () => {',
  '  // @declapract:review: Stage.DEVELOPMENT is axis-ambiguous — pick by hand, then delete this marker',
  "  return { stage: 'dev' };",
  '};',
  '',
].join('\n');

const FILE_FIXED = [
  'export const getQuote = () => {',
  "  return { stage: 'prep' };",
  '};',
  '',
].join('\n');

describe('declapract.upgrade markers (acceptance)', () => {
  given('[case1] a linked repo with one marker left in source', () => {
    const scene = useBeforeAll(async () => {
      const dir = await genTestDir({ slug: 'declapract-markers-acceptance' });
      const markedFile = path.join(dir, 'src', 'logic', 'getQuote.ts');
      fs.mkdirSync(path.dirname(markedFile), { recursive: true });
      fs.writeFileSync(markedFile, FILE_WITH_MARKER);
      return { dir, markedFile };
    });

    when('[t0] a driver runs markers', () => {
      const res = useBeforeAll(async () =>
        runViaRhachet({ dir: scene.dir, args: ['markers'] }),
      );

      then(
        'it refuses at exit 2 and names the file, the line, and the marker',
        () => {
          expect(res.code).toBe(2);
          expect(res.stdout).toContain('passed: false');
          expect(res.stdout).toContain('src/logic/getQuote.ts:2');
        },
      );
    });

    when('[t1] the marker is fixed and its line deleted', () => {
      const res = useBeforeAll(async () => {
        fs.writeFileSync(scene.markedFile, FILE_FIXED);
        return runViaRhachet({ dir: scene.dir, args: ['markers'] });
      });

      then('it passes at exit 0 and reports none', () => {
        expect(res.code).toBe(0);
        expect(res.stdout).toContain('passed: true');
      });
    });
  });
});
