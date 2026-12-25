import { isBashInvokedCommand } from './isBashInvokedCommand';

/**
 * .what = of the given hook commands, the ones that are not the one kind this role registers
 * .why = every command this role registers takes exactly one shape — `bash <ported path>`
 *        for an init hook. a command of any other shape is one nobody declared, so it is
 *        the set an assertion wants to find empty.
 *
 * 🔴 .note = `rhachet roles boot` is NOT a registered shape. rhachet ≥ 1.49 renders every
 *            enrolled role's briefs into the brain dir's `boot.md`, and `repo introspect`
 *            refuses a role that also boots itself via an onBoot hook. a boot command in
 *            the registry is unaccounted, and the build would fail on it anyway.
 *
 * ⚠️ .note = this reads as a KIND test — "is it the registered kind?" — never as a SHAPE
 *            test. whether a bash-invoked path holds its `.sh`-under-the-ported-tree
 *            shape is `asMalformedHookPaths`, a separate claim in a separate assertion.
 *            ⇒ the two must not be fused into one predicate.
 */
export const asUnaccountedCommands = (input: {
  commands: string[];
}): string[] =>
  input.commands.filter((command) => !isBashInvokedCommand({ command }));
