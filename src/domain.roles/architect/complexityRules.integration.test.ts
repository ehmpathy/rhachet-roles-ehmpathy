import * as fs from 'fs';
import * as path from 'path';
import { given, then, when } from 'test-fns';

const PRACTICES_DIR = path.join(__dirname, 'briefs', 'practices');

/**
 * .what = the count of blockers a rule file names
 * .why  = the rubric reads the `.md`, the boot reads the `.min`, and both must grade one design the same way
 */
const asBlockerCountOfMd = (input: { file: string }): number =>
  fs
    .readFileSync(path.join(PRACTICES_DIR, input.file), 'utf-8')
    .split('\n')
    .filter((line) => line.trimEnd().endsWith('= **blocker**')).length;

const asBlockerCountOfMin = (input: { file: string }): number => {
  const line = fs
    .readFileSync(path.join(PRACTICES_DIR, input.file), 'utf-8')
    .split('\n')
    .find((text) => text.startsWith('blocker:'));
  if (!line) return 0;
  return line.replace('blocker:', '').split(' · ').length;
};

describe('complexity rules', () => {
  given('[case2] the rubric skill names each rule by a booted path', () => {
    when('[t0] the paths of the rubric skill are read', () => {
      then('each rule file exists on disk', () => {
        const skill = fs.readFileSync(
          path.join(
            __dirname,
            'skills/review/review.rubric=arch-hazards-maintenance.sh',
          ),
          'utf-8',
        );
        const found: string[] = [];
        for (const hit of skill.matchAll(
          /'\.agent\/repo=ehmpathy\/role=architect\/briefs\/([^']+\.md)'/g,
        ))
          found.push(hit[1]!);
        expect(found.length).toBeGreaterThan(0);
        const absent = found.filter(
          (rel) => !fs.existsSync(path.join(__dirname, 'briefs', rel)),
        );
        expect(absent).toEqual([]);
      });
    });
  });

  given('[case1] each rule has an `.md` and a booted `.min` twin', () => {
    for (const rule of [
      'rule.require.complexity-collapse',
      'rule.forbid.complexity-expansion',
    ]) {
      when(`[t0] ${rule} names its blockers`, () => {
        then('the `.min` names as many blockers as the `.md`', () => {
          expect(asBlockerCountOfMin({ file: `${rule}.md.min` })).toEqual(
            asBlockerCountOfMd({ file: `${rule}.md` }),
          );
        });
      });
    }
  });
});
