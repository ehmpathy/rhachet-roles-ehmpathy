import glob from 'fast-glob';
import * as fs from 'fs';
import * as path from 'path';
import { given, then, useThen, when } from 'test-fns';

/**
 * .what = clamp for the lifted files that cite tools or rules this package does not ship
 * .why  = each such citation is a dangle a crew meets as "skill not found" or an unread rule;
 *         the pr lists each one beside its reseed dream, and this test keeps that list true:
 *         a new citation, or a shipped fix, turns it red
 */
describe('lifted dangles', () => {
  const rolesDir = __dirname;

  // names that live only downstream, in ahbode's repo-local skills and bhuild's behaver mod
  const namesDownstreamOnly = [
    'glossary.check',
    'glossary.json',
    'rule.require.facts-table-in-blueprints',
  ];

  // the files that cite one of them, relative to src/domain.roles/
  const filesCitedExpected = [
    'architect/briefs/practices/domain.language/names/kind=_/howto.check-names-against-the-glossary.md',
    'architect/briefs/practices/domain.language/names/kind=_/rule.forbid.ungrounded-words-in-names.md',
    'architect/briefs/practices/domain.language/names/kind=_/rule.require.grade-names-against-their-set-and-callers.md',
    'architect/briefs/practices/domain.language/names/kind=_/rule.require.symmetric-qualifier-sets.md',
    'architect/briefs/practices/domain.language/terms/rule.forbid.mixed-synonym-families.md',
    'architect/briefs/practices/domain.language/terms/rule.forbid.overloaded-terms.md',
    'architect/briefs/practices/domain.operations/catalog.of=decomposition-rules.md',
    'architect/briefs/practices/domain.operations/howto.lint-the-operation-graph.md',
    'architect/briefs/practices/domain.operations/rule.forbid.public-steps-of-a-fact.md',
    'architect/skills/domain.operations/domain.operations.lint.js',
    'architect/skills/domain.operations/domain.operations.lint.sh',
  ].sort();

  given('[case1] the briefs and skills of every role', () => {
    when('[t0] each file is scanned for a downstream-only name', () => {
      const result = useThen('it is scanned', async () => {
        const files = glob.sync(['*/briefs/**/*', '*/skills/**/*'], {
          cwd: rolesDir,
          dot: true,
          onlyFiles: true,
          ignore: ['**/__snapshots__/**', '**/.test/**', '**/*.test.ts'],
        });
        const filesCited = files
          .filter((rel) => {
            const text = fs.readFileSync(path.join(rolesDir, rel), 'utf-8');
            return namesDownstreamOnly.some((name) => text.includes(name));
          })
          .sort();
        return { filesCited };
      });

      then('the files that cite one equal the recorded dangle list', () => {
        expect(result.filesCited).toEqual(filesCitedExpected);
      });
    });
  });

  given('[case2] the tools and rules the dangles name', () => {
    when('[t0] the package is searched for each', () => {
      const result = useThen('it is searched', async () => ({
        skillsGlossaryCheck: glob.sync('*/skills/**/glossary.check.sh', {
          cwd: rolesDir,
        }),
        rulesFactsTable: glob.sync(
          '*/briefs/**/rule.require.facts-table-in-blueprints*',
          { cwd: rolesDir },
        ),
      }));

      then(
        'none ships yet; once one does, drop its dangle from the list above',
        () => {
          expect(result.skillsGlossaryCheck).toEqual([]);
          expect(result.rulesFactsTable).toEqual([]);
        },
      );
    });
  });
});
