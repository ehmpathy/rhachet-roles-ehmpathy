import glob from 'fast-glob';
import * as fs from 'fs';
import * as path from 'path';
import { given, then, useThen, when } from 'test-fns';

/**
 * .what = clamp for each role's practices index: every on-demand brief is listed, every listed path exists
 * .why  = the index is the only way a clone finds a brief that sits under `not:`. those `not:` entries
 *         are globs, so a new brief drops out of discovery in silence unless a test reads both sides
 */
describe('briefs/practices/.readme.md', () => {
  const rolesWithIndex = ['architect', 'mechanic'];

  /**
   * .what = the brief paths a role's boot.yml marks as "practices read on demand", globs expanded
   * .why  = the boot.yml comment that opens that block is the index's contract; entries above it
   *         (catalog members, term-ban examples) are found from their root, not from the index
   */
  const getAllOnDemandBriefs = (input: { roleDir: string }): string[] => {
    const bootLines = fs
      .readFileSync(path.join(input.roleDir, 'boot.yml'), 'utf-8')
      .split('\n');
    const blockAt = bootLines.findIndex((line) =>
      line.includes('# practices read on demand'),
    );
    if (blockAt < 0) return [];
    const blockEndAt = bootLines.findIndex(
      (line, index) => index > blockAt && /^\s*skills:/.test(line),
    );
    const patterns = bootLines
      .slice(blockAt, blockEndAt < 0 ? undefined : blockEndAt)
      .flatMap((line) => line.match(/^\s*-\s+(briefs\/\S+)/)?.[1] ?? []);
    return glob
      .sync(patterns, { cwd: input.roleDir, dot: true })
      .filter((rel) => !rel.endsWith('.min') && !rel.includes('.demo='))
      .sort();
  };

  /**
   * .what = the briefs `not:` entries above the on-demand block that name one literal file
   * .why  = entries above the block are found from a root by formula, so each must be a glob;
   *         a literal path there would sit outside the index and outside discovery
   */
  const getAllLiteralBriefsAboveOnDemand = (input: {
    roleDir: string;
  }): string[] => {
    const bootLines = fs
      .readFileSync(path.join(input.roleDir, 'boot.yml'), 'utf-8')
      .split('\n');
    const notAt = bootLines.findIndex((line) => /^\s*not:/.test(line));
    const blockAt = bootLines.findIndex((line) =>
      line.includes('# practices read on demand'),
    );
    if (notAt < 0 || blockAt < 0) return [];
    return bootLines
      .slice(notAt, blockAt)
      .flatMap((line) => line.match(/^\s*-\s+(briefs\/\S+)/)?.[1] ?? [])
      .filter((entry) => !entry.includes('*'));
  };

  /**
   * .what = the paths an index names, as backtick spans that end in `.md`, relative to the role dir
   * .why  = the index names each brief relative to briefs/practices/, in a list item or in a cue
   *         line ("start at `…`"); a template span such as `<rule>.demo=<slug>.md` names no file
   */
  const getAllIndexedBriefs = (input: { roleDir: string }): string[] => {
    const indexText = fs.readFileSync(
      path.join(input.roleDir, 'briefs/practices/.readme.md'),
      'utf-8',
    );
    return [...indexText.matchAll(/`([^`\s<>]+\.md)`/g)]
      .flatMap((match) => (match[1] ? [`briefs/practices/${match[1]}`] : []))
      .sort();
  };

  rolesWithIndex.forEach((role, index) =>
    given(`[case${index + 1}] the ${role} role`, () => {
      const roleDir = path.join(__dirname, role);

      when('[t0] its boot.yml and its index are read', () => {
        const result = useThen('both sides are read', async () => ({
          onDemand: getAllOnDemandBriefs({ roleDir }),
          indexed: getAllIndexedBriefs({ roleDir }),
        }));

        then('the boot.yml marks at least one brief as read on demand', () => {
          expect(result.onDemand.length).toBeGreaterThan(0);
        });
        then('every on-demand brief is listed in the index', () => {
          const unlisted = result.onDemand.filter(
            (rel) => !result.indexed.includes(rel),
          );
          expect(unlisted).toEqual([]);
        });
        then(
          'every briefs `not:` entry above the on-demand block is a glob, never a literal file',
          () => {
            expect(getAllLiteralBriefsAboveOnDemand({ roleDir })).toEqual([]);
          },
        );
        then('every indexed path exists in the role', () => {
          const absent = result.indexed.filter(
            (rel) => !fs.existsSync(path.join(roleDir, rel)),
          );
          expect(absent).toEqual([]);
        });
      });
    }),
  );
});
