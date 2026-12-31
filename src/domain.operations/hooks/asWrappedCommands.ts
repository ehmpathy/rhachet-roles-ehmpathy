/**
 * .what = of the given hook commands, the ones that still reach an init through
 *         the `rhachet run --init` wrapper
 * .why = the wrapper costs ~10 forks plus a bun runner boot per invocation, paid
 *        on every tool call that matches the hook. lever B removed it from all 14
 *        init hooks; this names the tell so a re-stamp cannot restore it quietly.
 *
 * 🔴 .note = the tell is `rhachet run` TOGETHER WITH `--init`, and the two tokens
 *            are NOT adjacent — the real command reads
 *            `rhachet run --repo X --role Y --init Z`. a naive
 *            `includes('rhachet run --init')` matches no command at all and
 *            passes vacuously, which is a clamp with no teeth.
 *
 * .note = a non-init rhachet command (e.g. `rhachet roles boot`) is NOT this tell: it
 *         carries no `--init`. whether such a command may be a hook at all is a
 *         separate claim — `asUnaccountedCommands` flags any shape but `bash <path>`.
 *
 * 🔴 .why a shared leaf = this predicate is asserted from three places — the unit
 *         test over `ROLE_MECHANIC`, and the reachability test over both the
 *         generated registry and the committed repo settings. it was restated
 *         inline at the unit call site, so the two-token tell lived in two files
 *         and no test could observe them drift apart. one leaf ⇒ a fix to the
 *         tell lands everywhere.
 */
export const asWrappedCommands = (input: { commands: string[] }): string[] =>
  input.commands.filter(
    (command) => command.includes('rhachet run') && command.includes('--init'),
  );
