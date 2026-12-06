import { given, then, when } from 'test-fns';

import { spawnSync } from 'node:child_process';
import * as path from 'node:path';

/**
 * .what = the render lib, run in bash as the verb sources it
 * .why = the verb's every render leans on these glyphs, depths, and streams; a
 *        regression here would bend all the verb snapshots at once, so the shape is
 *        clamped at its source
 * .note = clamps of the render lib, not catalog experiences: these [caseN] labels count
 *         within this file alone and name no entry of the vision catalog
 */
describe('git.package.install output.sh', () => {
  const libPath = path.join(__dirname, 'output.sh');

  const runLib = (input: {
    body: string;
  }): { stdout: string; stderr: string; exitCode: number } => {
    const result = spawnSync(
      'bash',
      ['-c', `source "${libPath}"; ${input.body}`],
      {
        encoding: 'utf-8',
      },
    );
    return {
      stdout: result.stdout ?? '',
      stderr: result.stderr ?? '',
      exitCode: result.status ?? 1,
    };
  };

  given('[case1] the branch glyph', () => {
    when('[t0] a child is the last, or is not', () => {
      then(
        'the last child gets └─, every other ├─, and the default is not last',
        () => {
          expect(runLib({ body: 'as_branch_glyph true' }).stdout).toEqual(
            '└─\n',
          );
          expect(runLib({ body: 'as_branch_glyph false' }).stdout).toEqual(
            '├─\n',
          );
          expect(runLib({ body: 'as_branch_glyph' }).stdout).toEqual('├─\n');
        },
      );
    });
  });

  given('[case2] a success render', () => {
    when(
      '[t0] a header, a root, leaves, a branch, and nested lines print',
      () => {
        const result = runLib({
          body: [
            'print_turtle_header "righteous!"',
            'print_tree_start "git.package.install"',
            'print_tree_leaf "mode" "apply"',
            'print_tree_branch "ran"',
            'print_nested "pnpm install --frozen-lockfile" "false" "true"',
            'print_tree_leaf "patches" "none declared" "true"',
          ].join('; '),
        });
        then('each line sits at its depth, under the right glyph', () => {
          expect(result.stdout).toEqual(
            [
              '🐢 righteous!',
              '',
              '🐚 git.package.install',
              '   ├─ mode: apply',
              '   ├─ ran',
              '   │  └─ pnpm install --frozen-lockfile',
              '   └─ patches: none declared',
              '',
            ].join('\n'),
          );
        });
        then('a success rides stdout alone', () => {
          expect(result.stderr).toEqual('');
        });
        then('the render matches its snapshot', () => {
          expect(result.stdout).toMatchSnapshot();
        });
      },
    );
  });

  given('[case3] a refusal render', () => {
    when(
      '[t0] the stream is both, and a constraint and its nested fix print',
      () => {
        const result = runLib({
          body: [
            'OUTPUT_STREAM="both"',
            'print_turtle_header "bummer dude..."',
            'print_tree_start "git.package.install"',
            'print_constraint "this install would purge node_modules"',
            'print_nested "fix: consent to the purge" "true" "true"',
            'print_nested_deep "rhx git.package.install --mode apply --purge allow" "true" "true"',
          ].join('; '),
        });
        then('the refusal reaches stdout and stderr both, identically', () => {
          expect(result.stdout).toContain(
            '✋ ConstraintError: this install would purge node_modules',
          );
          expect(result.stderr).toEqual(result.stdout);
        });
        then(
          'the nested fix and its command sit under the last branch, with no trunk',
          () => {
            expect(result.stdout).toContain(
              '      └─ fix: consent to the purge\n',
            );
            expect(result.stdout).toContain(
              '         └─ rhx git.package.install --mode apply --purge allow\n',
            );
          },
        );
        then('the render matches its snapshot', () => {
          expect(result.stdout).toMatchSnapshot();
        });
      },
    );

    when('[t1] a malfunction prints', () => {
      const result = runLib({
        body: 'OUTPUT_STREAM="both"; print_malfunction "pnpm install failed (pnpm exit 1)"',
      });
      then(
        'it opens with the qualified malfunction header, on both streams',
        () => {
          expect(result.stdout).toEqual(
            '   └─ 💥 MalfunctionError: pnpm install failed (pnpm exit 1)\n',
          );
          expect(result.stderr).toEqual(result.stdout);
        },
      );
    });
  });
});
