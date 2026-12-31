import { spawnSync } from 'child_process';
import { mkdirSync, symlinkSync, writeFileSync } from 'fs';
import * as path from 'path';
import { genTempDir, given, then, when } from 'test-fns';

import { isSplitLayoutAtDir } from './isSplitLayoutAtDir';

/**
 * .what = the shell twin's verdict for one `.claude` dir: `is_split_layout_dir`, same argument
 * .why = the hooks decide the layout in bash; the tests decide it in ts. both must agree
 */
const isSplitLayoutAtDirViaShell = (input: { claudeDir: string }): boolean => {
  const lib = path.join(
    __dirname,
    '..',
    'domain.roles',
    'mechanic',
    'inits',
    'claude.hooks',
    'permissions.layers.operations.sh',
  );
  const result = spawnSync(
    'bash',
    ['-c', 'source "$1" && is_split_layout_dir "$2"', '_', lib, input.claudeDir],
    { encoding: 'utf-8' },
  );
  if (result.status !== 0 && result.status !== 1)
    throw new Error(`is_split_layout_dir malfunctioned: ${result.stderr}`);
  return result.status === 0;
};

/**
 * .what = one fixture dir per layout shape the two predicates must agree on
 */
const FIXTURES: {
  description: string;
  lay: (input: { claudeDir: string }) => void;
  expected: boolean;
}[] = [
  {
    description: 'only settings.of.repo.json',
    lay: ({ claudeDir }) =>
      writeFileSync(path.join(claudeDir, 'settings.of.repo.json'), '{}\n'),
    expected: true,
  },
  {
    description: 'only a real settings.of.grove.json file',
    lay: ({ claudeDir }) =>
      writeFileSync(path.join(claudeDir, 'settings.of.grove.json'), '{}\n'),
    expected: true,
  },
  {
    description: 'only a settings.of.grove.json link whose target is absent',
    lay: ({ claudeDir }) =>
      symlinkSync(
        path.join(claudeDir, 'absent.settings.json'),
        path.join(claudeDir, 'settings.of.grove.json'),
      ),
    expected: true,
  },
  {
    description: 'only settings.json (the old layout)',
    lay: ({ claudeDir }) =>
      writeFileSync(path.join(claudeDir, 'settings.json'), '{}\n'),
    expected: false,
  },
  {
    description: 'an empty .claude dir',
    lay: () => undefined,
    expected: false,
  },
];

describe('isSplitLayoutAtDir · parity with is_split_layout_dir', () => {
  FIXTURES.forEach((fixture, index) =>
    given(`[case${index + 1}] a .claude dir with ${fixture.description}`, () => {
      when('[t0] both predicates read it', () => {
        then(`both say split=${fixture.expected}`, () => {
          // the dir is not named `.claude`, so neither twin may lean on the name
          const dir = genTempDir({ slug: `split-layout-parity-${index + 1}` });
          const claudeDir = path.join(dir, 'brain.claude');
          mkdirSync(claudeDir, { recursive: true });
          fixture.lay({ claudeDir });

          expect(isSplitLayoutAtDir({ claudeDir })).toEqual(fixture.expected);
          expect(isSplitLayoutAtDirViaShell({ claudeDir })).toEqual(
            fixture.expected,
          );
        });
      });
    }),
  );
});
