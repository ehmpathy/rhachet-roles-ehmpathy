import { mkdirSync, symlinkSync, writeFileSync } from 'fs';
import * as path from 'path';
import { genTempDir, given, then, when } from 'test-fns';

import { getOneRepoSettingsPath } from './getOneRepoSettingsPath';

/**
 * .what = one case per path the util can name
 * .why = four repo tests read the repo's allowlist and hooks through this util. a wrong path on the
 *        split layout reads the home defaults, which carry no role rules, so each suite would test
 *        an empty file and pass
 */
const CASES: {
  description: string;
  lay: (input: { claudeDir: string }) => void;
  expected: 'settings.of.repo.json' | 'settings.json';
}[] = [
  {
    description: 'the old layout: a real settings.json, no split-layout file',
    lay: ({ claudeDir }) =>
      writeFileSync(path.join(claudeDir, 'settings.json'), '{}\n'),
    expected: 'settings.json',
  },
  {
    description: 'the split layout: settings.of.repo.json present',
    lay: ({ claudeDir }) => {
      writeFileSync(path.join(claudeDir, 'settings.of.repo.json'), '{}\n');
      symlinkSync(
        path.join(claudeDir, 'absent.home.settings.json'),
        path.join(claudeDir, 'settings.json'),
      );
    },
    expected: 'settings.of.repo.json',
  },
  {
    description:
      'a split dir that lost settings.of.repo.json: only the dangle grove entry is left',
    lay: ({ claudeDir }) =>
      symlinkSync(
        path.join(claudeDir, 'absent.home.settings.json'),
        path.join(claudeDir, 'settings.of.grove.json'),
      ),
    expected: 'settings.of.repo.json',
  },
];

describe('getOneRepoSettingsPath', () => {
  CASES.forEach((thisCase, index) =>
    given(`[case${index + 1}] ${thisCase.description}`, () => {
      when('[t0] the util names the repo settings file', () => {
        then(`it names ${thisCase.expected}`, () => {
          // the dir is not named `.claude`, so the util may not lean on the name
          const dir = genTempDir({ slug: `repo-settings-path-${index + 1}` });
          const claudeDir = path.join(dir, 'brain.claude');
          mkdirSync(claudeDir, { recursive: true });
          thisCase.lay({ claudeDir });

          expect(getOneRepoSettingsPath({ claudeDir })).toEqual(
            path.join(claudeDir, thisCase.expected),
          );
        });
      });
    }),
  );
});
