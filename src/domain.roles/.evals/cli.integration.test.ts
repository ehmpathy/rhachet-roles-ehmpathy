import { spawnSync } from 'child_process';
import * as path from 'path';
import { given, then, when } from 'test-fns';

const CLI_PATH = path.join(__dirname, 'cli.ts');
const TSX_PATH = path.join(
  __dirname,
  '..',
  '..',
  '..',
  'node_modules/.bin/tsx',
);

/**
 * .what = run the eval cli as a maintainer does
 * .why  = the help and the two refusals are the surfaces a human reads
 */
const runCli = (args: string[]) => {
  const result = spawnSync(TSX_PATH, [CLI_PATH, ...args], {
    stdio: ['pipe', 'pipe', 'pipe'],
  });
  return {
    stdout: result.stdout?.toString() ?? '',
    stderr: result.stderr?.toString() ?? '',
    exitCode: result.status ?? 1,
  };
};

describe('eval cli', () => {
  given('[case1] no command', () => {
    when('[t0] help is shown', () => {
      then('it names run and compare, and the rubric option', () => {
        const result = runCli([]);
        expect(result.exitCode).toBe(0);
        expect(result.stdout).toContain('run --rubric <slug>');
        expect(result.stdout).not.toContain('--role');
        expect(result.stdout).toMatchSnapshot();
      });
    });
  });

  given('[case2] run with no rubric', () => {
    when('[t0] the cli refuses', () => {
      then('exit 2 and the error names the fix', () => {
        const result = runCli(['run']);
        expect(result.exitCode).toBe(2);
        expect(result.stderr).toContain('✋ ConstraintError:');
        expect(result.stderr).not.toMatch(
          /ConstraintError:[^\n]*ConstraintError:/,
        );
        expect(result.stderr).toMatchSnapshot();
      });
    });
  });

  given('[case3] run with an unknown rubric', () => {
    when('[t0] the cli refuses', () => {
      then('exit 2 and the error names the fix', () => {
        const result = runCli(['run', '--rubric', 'not-a-rubric']);
        expect(result.exitCode).toBe(2);
        expect(result.stderr).toContain('✋ ConstraintError:');
        expect(result.stderr).toContain('not-a-rubric');
        expect(result.stderr).toMatchSnapshot();
      });
    });
  });

  given('[case5] run with the dropped --role flag', () => {
    when('[t0] the cli refuses', () => {
      then('exit 2 and the error tells the flag is gone', () => {
        const result = runCli([
          'run',
          '--rubric',
          'arch-hazards-maintenance',
          '--role',
          'architect',
        ]);
        expect(result.exitCode).toBe(2);
        expect(result.stderr).toContain('--role is gone');
      });
    });
  });

  given('[case4] compare with a known rubric and no brains', () => {
    when('[t0] the cli refuses', () => {
      then('exit 2 and the error names both flags', () => {
        const result = runCli([
          'compare',
          '--rubric',
          'arch-hazards-maintenance',
        ]);
        expect(result.exitCode).toBe(2);
        expect(result.stderr).toContain('--brains');
        expect(result.stderr).toMatchSnapshot();
      });
    });
  });
});
