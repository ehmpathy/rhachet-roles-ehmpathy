import { given, then, when } from 'test-fns';

import { getRoleRegistry } from './getRoleRegistry';

/**
 * .what = no role this repo ships boots itself via a `rhachet roles boot` hook
 * .why = rhachet ≥ 1.49 renders every enrolled role's briefs into the brain dir's `boot.md`,
 *        and `repo introspect` refuses a role that also boots itself via an onBoot hook. the
 *        cases come from the registry, so a role added later is clamped the day it ships
 */
describe('getRoleRegistry · no role boots itself', () => {
  const { roles } = getRoleRegistry();

  given('[case0] the shipped role registry', () => {
    when('[t0] the registry is read', () => {
      then('the registry ships at least one role', () => {
        expect(roles.length).toBeGreaterThan(0);
      });
    });
  });

  roles.forEach((role, index) =>
    given(`[case${index + 1}] the ${role.slug} role`, () => {
      when('[t0] its onBoot hooks are inspected', () => {
        then('none runs `rhachet roles boot`', () => {
          const commands = (role.hooks?.onBrain?.onBoot ?? []).map(
            (hook) => hook.command,
          );
          expect(
            commands.filter((command) => command.includes('roles boot')),
          ).toEqual([]);
        });
      });
    }),
  );
});
