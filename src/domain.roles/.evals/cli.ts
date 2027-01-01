#!/usr/bin/env npx tsx

/**
 * .what = CLI entrypoint for review eval infrastructure
 * .why = enables shell skill to invoke evals and emit results to cache
 */
import * as fs from 'fs';
import { ConstraintError, MalfunctionError } from 'helpful-errors';
import * as path from 'path';

import { getOneRoleOfRubric } from '@src/domain.operations/evals/getOneRoleOfRubric';

import { getAllEvalCasesForRubric } from './case/getAllEvalCasesForRubric';
import {
  compareBrains,
  formatBrainComparisonTable,
} from './eval/compareBrains';
import { runReviewEval } from './eval/runReviewEval';
import type { EvalSummary } from './schemas';

/**
 * .what = format eval summary as markdown
 */
const formatEvalSummary = (input: { summary: EvalSummary }): string => {
  const { summary } = input;
  const lines: string[] = [];

  lines.push(`# eval: ${summary.rubric}`);
  lines.push('');
  lines.push(`- brain: ${summary.brain ?? '(default)'}`);
  lines.push(`- cases: ${summary.passedCases}/${summary.totalCases} passed`);
  lines.push(`- sensitivity: ${(summary.avgSensitivity * 100).toFixed(0)}%`);
  lines.push(`- specificity: ${(summary.avgSpecificity * 100).toFixed(0)}%`);
  lines.push(`- duration: ${(summary.totalDurationMs / 1000).toFixed(1)}s`);
  lines.push('');
  lines.push('## verdicts');
  lines.push('');
  lines.push('| case | sensitivity | specificity | exit |');
  lines.push('|------|-------------|-------------|------|');

  for (const verdict of summary.verdicts) {
    const sens = `${(verdict.sensitivity * 100).toFixed(0)}%`;
    const spec = `${(verdict.specificity * 100).toFixed(0)}%`;
    lines.push(
      `| ${verdict.evalCase.id} | ${sens} | ${spec} | ${verdict.reviewResult.exitCode} |`,
    );
  }

  return lines.join('\n');
};

const usage = `
usage:
  rhx review.eval rubrics                                    # list available rubrics
  rhx review.eval run --rubric <slug>                        # run eval for rubric
  rhx review.eval compare --rubric <slug> --brains <b1,b2>   # compare brains
  rhx review.eval help                                       # this screen

options:
  --rubric    rubric slug (e.g., mech-failhides); its role is inferred from the rubric's skill
  --brains    comma-separated brain list (e.g., openrouter/deepseek/flash,xai/grok/code-fast-1)
  --output    directory for a copy of the table (the table always prints)
`;

const parseArgs = (
  args: string[],
): { command: string; options: Record<string, string> } => {
  const command = args[0] ?? 'help';
  const options: Record<string, string> = {};

  for (let i = 1; i < args.length; i++) {
    const arg = args[i]!;
    if (arg.startsWith('--')) {
      const key = arg.slice(2);
      const value = args[i + 1];
      if (value && !value.startsWith('--')) {
        options[key] = value;
        i++;
      }
    }
  }

  return { command, options };
};

/**
 * .what = the roles whose skills declare review rubrics
 * .why = a role absent here is unseen by list, run, and compare
 */
const ROLES_WITH_RUBRICS = ['architect', 'ergonomist', 'mechanic'];

const FIX_RUBRIC = 'rhx review.eval rubrics, then pass one slug as --rubric';

/**
 * .what = the role that owns the rubric a flag names, or null when absent or unknown
 */
const getRoleOfRubricArg = (input: { rubric: string | undefined }) =>
  input.rubric
    ? getOneRoleOfRubric({
        rubric: input.rubric,
        roles: ROLES_WITH_RUBRICS,
        domainRolesDir: path.join(__dirname, '..'),
      })
    : null;

const listRubrics = async (): Promise<void> => {
  const evalsDir = __dirname;
  const domainRolesDir = path.join(__dirname, '..');

  const rubrics: Array<{
    role: string;
    rubric: string;
    cases: number | string;
  }> = [];

  for (const role of ROLES_WITH_RUBRICS) {
    const skillsDir = path.join(domainRolesDir, role, 'skills', 'review');
    if (!fs.existsSync(skillsDir)) continue;

    // sorted, since readdir order differs across filesystems and the table is snapped
    const files = fs.readdirSync(skillsDir).sort();
    for (const file of files) {
      const match = file.match(/^review\.rubric=(.+)\.sh$/);
      if (match) {
        const rubric = match[1]!;

        // a rubric with no case dir has no cases, which is no load to fail
        if (!fs.existsSync(path.join(evalsDir, 'cases', rubric))) {
          rubrics.push({ role, rubric, cases: 0 });
          continue;
        }
        try {
          const cases = getAllEvalCasesForRubric({ rubric, evalsDir });
          rubrics.push({ role, rubric, cases: cases.length });
        } catch {
          // a failed load reads apart from a rubric with no cases
          rubrics.push({ role, rubric, cases: 'load failed' });
        }
      }
    }
  }

  console.log('\navailable rubrics:\n');
  console.log('| role | rubric | eval cases |');
  console.log('|------|--------|------------|');
  for (const r of rubrics) {
    console.log(`| ${r.role} | ${r.rubric} | ${r.cases} |`);
  }
  console.log('');
};

const runEval = async (options: Record<string, string>): Promise<void> => {
  // find the role that owns the rubric
  const { rubric, output } = options;
  const role = getRoleOfRubricArg({ rubric });

  // halt when the rubric is absent or unknown
  if (!rubric)
    throw new ConstraintError('--rubric is required', { fix: FIX_RUBRIC });
  if (!role)
    throw new ConstraintError('--rubric names no known rubric', {
      rubric,
      fix: FIX_RUBRIC,
    });

  const evalsDir = __dirname;
  const domainRolesDir = path.join(__dirname, '..');

  console.log(`\neval: ${rubric} (role=${role})\n`);

  const summary = await runReviewEval({
    rubric,
    role,
    domainRolesDir,
    evalsDir,
  });

  const formatted = formatEvalSummary({ summary });

  // the table is the answer, so it prints whether or not a copy is written
  console.log(formatted);
  if (output) {
    const outputPath = path.join(output, `eval.${rubric}.${Date.now()}.md`);
    fs.mkdirSync(path.dirname(outputPath), { recursive: true });
    fs.writeFileSync(outputPath, formatted);
    console.log(`\noutput: ${outputPath}`);
  }
};

const runCompare = async (options: Record<string, string>): Promise<void> => {
  // find the role that owns the rubric
  const { rubric, brains, output } = options;
  const role = getRoleOfRubricArg({ rubric });

  // halt when the rubric is unknown or the brains are absent
  if (!rubric)
    throw new ConstraintError('--rubric is required', { fix: FIX_RUBRIC });
  if (!role)
    throw new ConstraintError('--rubric names no known rubric', {
      rubric,
      fix: FIX_RUBRIC,
    });
  if (!brains)
    throw new ConstraintError('--brains is required', {
      fix: 'pass a comma list of brain slugs as --brains',
    });

  const brainList = brains.split(',');
  const evalsDir = __dirname;
  const domainRolesDir = path.join(__dirname, '..');

  console.log(`\ncompare: ${rubric} (role=${role})`);
  console.log(`brains: ${brainList.join(', ')}\n`);

  const comparison = await compareBrains({
    rubric,
    role,
    brains: brainList,
    domainRolesDir,
    evalsDir,
  });

  const formatted = formatBrainComparisonTable({ comparison });

  console.log(formatted);
  if (output) {
    const outputPath = path.join(output, `compare.${rubric}.${Date.now()}.md`);
    fs.mkdirSync(path.dirname(outputPath), { recursive: true });
    fs.writeFileSync(outputPath, formatted);
    console.log(`\noutput: ${outputPath}`);
  }
};

const main = async (): Promise<void> => {
  const args = process.argv.slice(2);
  const { command, options } = parseArgs(args);

  // the role is inferred from the rubric, so a flag for it would be silently ignored
  if (options.role)
    throw new ConstraintError(
      '--role is not a flag; the rubric names its role',
      {
        fix: 'drop --role',
      },
    );

  switch (command) {
    case 'list':
      await listRubrics();
      break;
    case 'run':
      await runEval(options);
      break;
    case 'compare':
      await runCompare(options);
      break;
    case 'help':
      console.log(usage);
      break;
    default:
      throw new ConstraintError('unknown command', {
        command,
        fix: 'rhx review.eval help, then pass one of rubrics, run, compare',
      });
  }
};

main().catch((err) => {
  // a constraint is the caller's to fix, so it exits 2 behind its own glyph
  // helpful-errors already names the class and the metadata in its message
  // an error goes to both streams (rule.require.skill-output-streams)
  if (err instanceof ConstraintError) {
    console.log(err.message);
    console.error(err.message);
    process.exit(2);
  }
  if (err instanceof MalfunctionError) {
    console.log(err.message);
    console.error(err.stack ?? err.message);
    process.exit(1);
  }
  console.error(
    '💥 MalfunctionError:',
    err instanceof Error ? (err.stack ?? err.message) : String(err),
  );
  process.exit(1);
});
