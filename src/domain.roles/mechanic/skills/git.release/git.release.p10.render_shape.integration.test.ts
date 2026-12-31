import { given, then, when } from 'test-fns';

import * as path from 'node:path';

/**
 * .what = every render of the release-on-approval pull keeps one root and no run-on hint
 * .why  = one output, one 🐚 (rule.require.treestruct-output); one 🥥 line, one fact or
 *         one act (rule.forbid.runon-branches). the snapshots pin what the build prints,
 *         so a shape check over each of them clamps every render at once
 */
const SNAPSHOT_FILES: string[] = [
  path.join(
    __dirname,
    '__snapshots__/git.release.p10.release_on_approval.integration.test.ts.snap',
  ),
  path.join(
    __dirname,
    '../git.pull.approval/__snapshots__/git.pull.approval.integration.test.ts.snap',
  ),
];

/**
 * .what = the renders a snapshot file contains, by test name
 * .why  = a jest snapshot file is commonjs: each export is one render
 */
const getAllRendersFromSnapshotFile = (input: {
  file: string;
}): { name: string; text: string }[] => {
  // biome-ignore lint/suspicious/noExplicitAny: a jest snapshot module has no types
  const renders: Record<string, any> = require(input.file);
  return Object.entries(renders).flatMap(([name, value]) => [
    { name, text: String(value) },
  ]);
};

/**
 * .what = the lines of each 🥥 block: from its header to the next blank line
 */
const getAllCoconutLines = (input: { text: string }): string[] => {
  const coconut: string[] = [];
  let inside = false;
  for (const line of input.text.split('\n')) {
    if (line.startsWith('🥥')) {
      inside = true;
      continue;
    }
    if (line.trim() === '' || line.trim() === '"') inside = false;
    if (inside) coconut.push(line);
  }
  return coconut;
};

/**
 * .what = the lines that open a 🐚 root, dim or not
 */
const getAllRootLines = (input: { text: string }): string[] =>
  input.text.split('\n').filter((line) => /^"?(\[dim\])?🐚/.test(line));

const renders = SNAPSHOT_FILES.flatMap((file) =>
  getAllRendersFromSnapshotFile({ file }),
);

describe('git.release.p10.render_shape', () => {
  given('[case1] each render of the release-on-approval pull', () => {
    when('[t0] its lines are read', () => {
      then('there are renders to read', () => {
        expect(renders.length).toBeGreaterThan(30);
      });

      then('each has at most one 🐚 at the start of a line', () => {
        const breaks = renders
          .filter((render) => getAllRootLines(render).length > 1)
          .flatMap((render) => [
            { name: render.name, roots: getAllRootLines(render) },
          ]);
        expect(breaks).toEqual([]);
      });

      then('no line under a 🥥 has a semicolon', () => {
        const breaks = renders.flatMap((render) => {
          const runons = getAllCoconutLines(render).filter((line) =>
            line.includes(';'),
          );
          return runons.length > 0 ? [{ name: render.name, runons }] : [];
        });
        expect(breaks).toEqual([]);
      });
    });
  });
});
