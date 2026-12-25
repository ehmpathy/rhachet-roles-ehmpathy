import { given, then, when } from 'test-fns';

import { asUnaccountedCommands } from './asUnaccountedCommands';

/**
 * .what = unit coverage for the KIND test over registered hook commands
 * .why = every command this role registers takes exactly one shape, so a command of
 *        any other shape is one nobody declared. the caller asserts this set is
 *        empty — and an empty result is also what a BROKEN predicate returns, so the
 *        cases that prove it discriminates are owed here rather than inferred from a
 *        green caller.
 *
 * ⚠️ this is a KIND test — "is it the registered kind?" — never a SHAPE test. whether
 *    a bash-invoked path holds its `.sh`-under-the-ported-tree shape is
 *    `asMalformedHookPaths`, a separate claim. ⇒ do not fuse the two.
 */
describe('asUnaccountedCommands', () => {
  const PORTED =
    'bash .agent/repo=ehmpathy/role=mechanic/inits/claude.hooks/pretooluse.forbid-terms.gerunds.sh';
  const BOOT =
    './node_modules/.bin/rhachet roles boot --repo ehmpathy --role mechanic';

  given('[case1] the registered kind', () => {
    when('[t0] a ported hook is walked', () => {
      then('it is not unaccounted', () => {
        expect(asUnaccountedCommands({ commands: [PORTED] })).toEqual([]);
      });
    });
  });

  given('[case2] a command of another kind', () => {
    when('[t0] the old wrapper command is walked', () => {
      then('it is unaccounted', () => {
        // the shape lever B retired. if a re-stamp restores it, this is one of
        // the two tells that catch it — the other is `asWrappedCommands`.
        const wrapped =
          './node_modules/.bin/rhachet run --repo ehmpathy --role mechanic --init claude.hooks/pretooluse.forbid-terms.gerunds';
        expect(asUnaccountedCommands({ commands: [wrapped] })).toEqual([
          wrapped,
        ]);
      });
    });

    when('[t1] a bare interpreter call is walked', () => {
      then('it is unaccounted', () => {
        expect(
          asUnaccountedCommands({ commands: ['node ./reef.hook.js'] }),
        ).toEqual(['node ./reef.hook.js']);
      });
    });

    when('[t2] a self-boot command is walked', () => {
      then('it is unaccounted', () => {
        // rhachet ≥ 1.49 renders role briefs into boot.md and its repo introspect
        // refuses a role that also boots itself, so a re-stamp that restores the
        // old onBoot boot hook must surface here, not pass as a declared kind
        expect(asUnaccountedCommands({ commands: [BOOT] })).toEqual([BOOT]);
      });
    });

    when('[t3] a self-boot command with a bare bin path is walked', () => {
      then('it is unaccounted too', () => {
        // the bare form must stay caught, so no later carve-out can re-admit it by its bin path
        const bootBare = 'rhachet roles boot --repo ehmpathy --role mechanic';
        expect(asUnaccountedCommands({ commands: [bootBare] })).toEqual([
          bootBare,
        ]);
      });
    });
  });

  given('[case3] a KIND-valid command whose path SHAPE is wrong', () => {
    when('[t0] the command is walked', () => {
      then('it is NOT unaccounted — shape is a different claim', () => {
        // 🔴 `bash /etc/riptide.sh` is a bash-invoked command, so its KIND is
        //    accounted for. that its path is malformed is `asMalformedHookPaths`'
        //    verdict, in its own assertion. one predicate that answered both would
        //    report a single failure for two distinct defects, and name the wrong one.
        expect(
          asUnaccountedCommands({ commands: ['bash /etc/riptide.sh'] }),
        ).toEqual([]);
      });
    });
  });

  given('[case4] a mix of accounted and unaccounted', () => {
    when('[t0] the mix is walked', () => {
      then('only the unaccounted come back', () => {
        expect(
          asUnaccountedCommands({
            commands: [PORTED, 'node ./reef.hook.js', BOOT],
          }),
        ).toEqual(['node ./reef.hook.js', BOOT]);
      });
    });
  });
});
