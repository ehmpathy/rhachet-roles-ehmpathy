import { readdirSync, readFileSync } from 'node:fs';

import { given, then, when } from 'test-fns';

/**
 * .what = answer whether a file has a line that makes the call, and is no comment
 */
const hasLineOfCall = (input: { text: string; call: string }): boolean =>
  input.text.split('\n').some((line) => line.trim().startsWith(input.call));

const getAllFilesOfJest = (input: { kind: 'config' | 'env' }): string[] =>
  readdirSync('.').filter((name) =>
    new RegExp(`^jest\\.[a-z]+\\.${input.kind}\\.ts$`).test(name),
  );

describe('callsOfJestConfigs', () => {
  given('[case1] every jest config of the repo', () => {
    const files = getAllFilesOfJest({ kind: 'config' });

    when('[t0] the configs are listed', () => {
      then('the three tiers are among them', () => {
        ['unit', 'integration', 'acceptance'].forEach((tier) =>
          expect(files).toContain(`jest.${tier}.config.ts`),
        );
      });
    });

    files.forEach((file) => {
      when(`[t1] ${file} is read`, () => {
        then('a line calls the pin of HOME, and it is no comment', () => {
          const text = readFileSync(file, 'utf-8');
          expect(hasLineOfCall({ text, call: 'useHomeOfTestRun()' })).toBe(
            true,
          );
        });
      });
    });
  });

  given('[case2] every jest env of the repo', () => {
    const files = getAllFilesOfJest({ kind: 'env' });

    when('[t0] the envs are listed', () => {
      then('the three tiers are among them', () => {
        ['unit', 'integration', 'acceptance'].forEach((tier) =>
          expect(files).toContain(`jest.${tier}.env.ts`),
        );
      });
    });

    files.forEach((file) => {
      when(`[t1] ${file} is read`, () => {
        then('a line installs the fence, and it is no comment', () => {
          const text = readFileSync(file, 'utf-8');
          expect(hasLineOfCall({ text, call: 'useFenceOfRealHome()' })).toBe(
            true,
          );
        });
      });
    });
  });

  given('[case3] a call that sits in a comment', () => {
    when('[t0] the line starts with a comment mark', () => {
      then('it is no call', () => {
        expect(
          hasLineOfCall({
            text: '// useFenceOfRealHome();',
            call: 'useFenceOfRealHome()',
          }),
        ).toBe(false);
      });
    });
  });
});
