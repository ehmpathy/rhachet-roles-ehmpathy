import { given, then, when } from 'test-fns';

import { asBashInvokedPaths } from '../../domain.operations/hooks/asBashInvokedPaths';
import { asMalformedHookPaths } from '../../domain.operations/hooks/asMalformedHookPaths';
import { asUnaccountedCommands } from '../../domain.operations/hooks/asUnaccountedCommands';
import { asWrappedCommands } from '../../domain.operations/hooks/asWrappedCommands';
import { ROLE_MECHANIC } from './getMechanicRole';

describe('getMechanicRole', () => {
  given('[case1] the mechanic role definition', () => {
    when('[t0] hooks property is accessed', () => {
      // .why = an exact count, not a floor: the three onBoot hooks are the
      //        permissions notice, the pr-watch daemon revive, and the
      //        post-compact verify reminder; no self-boot hook remains (see [t1]).
      //        a dropped hook or a re-added self-boot hook each turn this red
      then('onBrain.onBoot holds exactly the 3 declared hooks', () => {
        expect(ROLE_MECHANIC.hooks?.onBrain?.onBoot?.length).toEqual(3);
      });

      then('onBrain.onTool contains at least 7 hooks', () => {
        expect(
          ROLE_MECHANIC.hooks?.onBrain?.onTool?.length,
        ).toBeGreaterThanOrEqual(7);
      });

      then('onBrain.onStop holds the git.package.patch nudge', () => {
        const hook = ROLE_MECHANIC.hooks?.onBrain?.onStop?.find((h) =>
          h.command.includes('stop.git-package-patch'),
        );
        expect(hook).toBeDefined();
        expect(hook?.timeout).toEqual('PT30S');
      });
    });

    when('[t1] onBoot hooks are inspected', () => {
      const hooks = ROLE_MECHANIC.hooks?.onBrain?.onBoot ?? [];
      const findHook = (pattern: string) =>
        hooks.find((h) => h.command.includes(pattern));

      then('notify-permissions hook is present', () => {
        const hook = findHook('notify-permissions');
        expect(hook).toBeDefined();
        expect(hook?.timeout).toEqual('PT10S');
      });

      then('trust-but-verify hook is present on PostCompact', () => {
        const hook = findHook('postcompact.trust-but-verify');
        expect(hook).toBeDefined();
        expect(hook?.timeout).toEqual('PT30S');
        expect(hook?.filter?.what).toEqual('PostCompact');
      });

      then('no hook boots a role via `roles boot --role`', () => {
        // 🔴 rhachet's `repo introspect` refuses any such hook, so `pnpm install`
        //    dies in this repo and the build dies before publish. boot.md already
        //    renders every booted role, so the hook is dead weight at best.
        const selfBoots = hooks
          .map((hook) => hook.command)
          .filter((command) => /roles boot\b.*--role\b/.test(command));
        expect(selfBoots).toEqual([]);
      });
    });

    when('[t2] onTool hooks are inspected', () => {
      const hooks = ROLE_MECHANIC.hooks?.onBrain?.onTool ?? [];
      const findHook = (name: string) =>
        hooks.find((h) => h.command.includes(name));

      // the four Bash forbid checks run inside check-permissions; a second registration
      // would run each twice on every call the head cannot prove clean
      // .note = which tools each absorbed check gates is proven positively in
      //         getMechanicRole.hooks-reachable.integration.test.ts
      then(
        'the four absorbed Bash checks are not registered on their own',
        () => {
          expect(
            [
              'forbid-test-background',
              'forbid-sedreplace-special-chars',
              'forbid-suspicious-shell-syntax',
              'forbid-stderr-redirect',
            ].filter((name) => findHook(name)),
          ).toEqual([]);
        },
      );

      then('check-permissions, which runs them, targets Bash', () => {
        const hook = findHook('pretooluse.check-permissions');
        expect(hook).toBeDefined();
        expect(hook?.filter?.what).toEqual('Bash');
        expect(hook?.filter?.when).toEqual('before');
      });

      // the two term checks run inside forbid-on-write; a second registration would run
      // each twice on every write the hook cannot prove clean
      then(
        'the two absorbed term checks are not registered on their own',
        () => {
          expect(
            ['forbid-terms.gerunds', 'forbid-terms.blocklist'].filter((name) =>
              findHook(name),
            ),
          ).toEqual([]);
        },
      );

      then('forbid-on-write, which runs them, targets Write|Edit', () => {
        const hook = findHook('pretooluse.forbid-on-write');
        expect(hook).toBeDefined();
        expect(hook?.filter?.what).toEqual('Write|Edit');
        expect(hook?.filter?.when).toEqual('before');
      });

      // forbid-on-write runs forbid-tmp-writes on a Write or Edit; the Read and Bash half
      // stays registered on its own
      then('forbid-tmp-writes targets Read|Bash alone', () => {
        const hook = findHook('pretooluse.forbid-tmp-writes');
        expect(hook).toBeDefined();
        expect(hook?.filter?.what).toEqual('Read|Bash');
      });

      then('check-permissions hook is present and targets Bash', () => {
        const hook = findHook('check-permissions');
        expect(hook).toBeDefined();
        expect(hook?.filter?.what).toEqual('Bash');
        expect(hook?.filter?.when).toEqual('before');
      });
    });

    when('[t3] all hooks use correct command format', () => {
      const allHooks = [
        ...(ROLE_MECHANIC.hooks?.onBrain?.onBoot ?? []),
        ...(ROLE_MECHANIC.hooks?.onBrain?.onTool ?? []),
        ...(ROLE_MECHANIC.hooks?.onBrain?.onStop ?? []),
      ];

      then('every command takes one of exactly two shapes', () => {
        // an init hook runs as `bash <ported path>` — no rhachet wrapper, since
        // the wrapper cost ~10 forks plus a bun runner boot per invocation.
        // `rhachet roles boot` stays wrapped: it is real TS work, not a hook.
        //
        // .note = the claim is split in two: THIS case asks "is every command
        //         one of the two kinds?" and the next asks "does every path of
        //         kind one hold its shape?". one regex over both would restate
        //         the ported-tree prefix a third time —
        //         `asMalformedHookPaths` owns that shape and `asHookCommand`
        //         owns the literal that generates it.
        //
        // 🔴 the pair is STRICTLY STRONGER than a single regex: the full
        //    `…\/claude\.hooks\/[a-zA-Z0-9.-]+\.sh$` shape implies the prefix,
        //    so no command a combined form catches can slip past the two.
        //
        // .note = `unaccounted` is a named leaf, never an inline map plus
        //         compound boolean — a reader learns "neither a ported hook
        //         invocation nor a boot command" by name rather than by eye, as
        //         with the other two claims in this block.
        const unaccounted = asUnaccountedCommands({
          commands: allHooks.map((hook) => hook.command),
        });

        expect(unaccounted).toEqual([]);
      });

      then('no hook reaches through the rhachet run wrapper', () => {
        // 🔴 the regression to catch. a re-stamp from a template, or a copy of a
        //    hook row from another role, restores the wrapper silently — the
        //    hook still works, and each tool call pays the boot again.
        // .note = the tell, and its `rhachet roles boot` carve-out, live WITH
        //         the predicate — see `asWrappedCommands`. restated inline, the
        //         two-token tell would sit in two files and no test could
        //         observe them drift apart.
        const wrapped = asWrappedCommands({
          commands: allHooks.map((hook) => hook.command),
        });

        expect(wrapped).toEqual([]);
      });

      then('every bash-invoked hook names a .sh under the ported tree', () => {
        // 🔴 lever B's hazard, at the shape level. a path that is absent fails
        //    with a non-2 exit, and claude code reads non-2 as "not blocked" —
        //    so the gate silently stops to gate, in every repo that ports this
        //    role. THAT the file exists is asserted in the reachability
        //    integration test (a unit test may not touch the filesystem,
        //    rule.forbid.unit.remote-boundaries); this pins the shape.
        // .note = both halves are named leaves. the `bash ` tell and the prefix
        //         strip are shared with `asAbsentHookPaths`, so the two cannot
        //         desync on WHICH commands they grade; the shape regex is this
        //         claim's alone.
        const malformed = asMalformedHookPaths({
          role: 'mechanic',
          paths: asBashInvokedPaths({
            commands: allHooks.map((hook) => hook.command),
          }),
        });

        expect(malformed).toEqual([]);
      });
    });

    when('[t4] role structure is captured', () => {
      then('ROLE_MECHANIC matches snapshot', () => {
        // replace absolute paths for deterministic snapshots across environments
        const asPathReplaced = (input: string): string =>
          input.replace(
            /\/[^\s"]+\/src\/domain\.roles\/mechanic/g,
            '<repo>/src/domain.roles/mechanic',
          );
        const roleJson = JSON.stringify(ROLE_MECHANIC, null, 2);
        const replaced = asPathReplaced(roleJson);
        expect(JSON.parse(replaced)).toMatchSnapshot();
      });
    });
  });
});
