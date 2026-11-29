import { Role } from 'rhachet';

/**
 * .what = the invocation of one ported init hook, by name
 * .why = the ported base path is ONE piece of domain knowledge — where a role's
 *        inits land in the .agent tree. it was written out in 14 string
 *        literals, so a rename or a re-stamp could desync one of them.
 *
 * 🔴 .note = a desync here is SILENT. a path that does not exist fails with a
 *            non-2 exit, and claude code reads non-2 as "not blocked" — so a
 *            typo RETIRES a gate rather than breaks it. no hook test would
 *            notice: they all invoke the hook by path directly. the reach
 *            assertion in getMechanicRole.hooks-reachable.integration.test.ts
 *            is the only guard that reads this config.
 */
const asHookCommand = (name: string): string =>
  `bash .agent/repo=ehmpathy/role=mechanic/inits/claude.hooks/${name}.sh`;

/**
 * .what = the mechanic role definition
 * .why = defines briefs, skills, inits, and hooks for the mechanic
 */
export const ROLE_MECHANIC: Role = Role.build({
  slug: 'mechanic',
  name: 'Mechanic',
  purpose: 'write code',
  readme: { uri: `${__dirname}/readme.md` },
  keyrack: { uri: `${__dirname}/keyrack.yml` },
  boot: { uri: `${__dirname}/boot.yml` },
  traits: [],
  briefs: {
    dirs: { uri: `${__dirname}/briefs` },
  },
  skills: {
    dirs: { uri: `${__dirname}/skills` },
    refs: [],
  },
  inits: {
    dirs: { uri: `${__dirname}/inits` },
    exec: [{ cmd: `${__dirname}/inits/init.claude.sh` }],
  },
  // .what = every init hook is invoked as `bash <ported path>`, never through
  //         `rhachet run --init`.
  //
  // .why  = the wrapper cost ~10 forks plus a bun runner boot BEFORE the hook
  //         ran at all: `sh -c` -> bin/run's readlink loop -> bin/run.bun ->
  //         the compiled binary -> spawnSync(shell:'/bin/bash') -> the hook.
  //         that bill was paid once per registered hook, per tool call — so a
  //         single Write paid it seven times over. a direct `bash` pays none
  //         of it.
  //
  // .note = each hook derives its own dir from ${BASH_SOURCE[0]}, so it finds
  //         its adjacent .jsonc data files from any cwd. the ported tree holds
  //         every hook AND its data.
  //
  // .note = exit codes pass through unchanged. the wrapper forwarded them too
  //         (executeInit -> InitExecutionError.exitCode -> process.exit), so
  //         a hook's exit 2 still blocks exactly as before.
  //
  // 🔴 .note = a path that does not exist fails with a non-2 exit, and claude
  //            code reads non-2 as "not blocked" — so a typo here silently
  //            RETIRES a gate rather than breaks it. no hook test would
  //            notice: they all invoke the hook by path directly. the reach
  //            assertion in getMechanicRole.hooks-reachable.integration.test.ts
  //            is the only guard that reads this config.
  hooks: {
    onBrain: {
      onBoot: [
        {
          command: asHookCommand('sessionstart.notify-permissions'),
          timeout: 'PT10S',
        },
        // .note = brings back the pr-watch daemon of a clone that holds a watch
        //         (a reboot or a kill ended it); silent when there is naught to do
        // .note = the timeout outruns the findsert's own bounds (10s lock wait + 20s
        //         boot wait), so a slow box hears the hook's line, never a kill mid-spawn
        {
          command: asHookCommand('sessionstart.git-pull-watch'),
          timeout: 'PT45S',
        },
        // .note = no `roles boot --role` hook here. briefs reach a session via the
        //         brain dir boot.md render, and rhachet's `repo introspect` refuses
        //         a role that boots itself (or any role) from a hook
        {
          command: asHookCommand('postcompact.trust-but-verify'),
          timeout: 'PT30S',
          filter: { what: 'PostCompact' },
        },
      ],
      onTool: [
        // .note = forbid-test-background, forbid-sedreplace-special-chars,
        //         forbid-suspicious-shell-syntax, and forbid-stderr-redirect are
        //         not registered: check-permissions runs each, in that order, on
        //         any call its fast head cannot prove clean, and merges their
        //         verdicts (see the head of pretooluse.check-permissions.sh)
        // .note = forbid-terms.gerunds and forbid-terms.blocklist are not registered,
        //         and forbid-tmp-writes is registered for Read|Bash alone: forbid-on-write
        //         runs the three, in that order, on any Write or Edit it cannot prove
        //         clean, and merges their verdicts (see the head of pretooluse.forbid-on-write.sh)
        // 🟡 .note = `timeout` FAILS OPEN. a PreToolUse hook that exceeds it is
        //            killed, and claude code reads a killed hook as NOT blocked
        //            — so the tool call proceeds, unrefused and undiagnosed.
        //            every timeout on this page carries that contract; it is
        //            called out here because the write gate covers the highest-cost
        //            path (a tripped write still runs its three checks and their
        //            execs, on the exact runqueue contention this role's fork trim
        //            targets). documented rather than eliminated — a hook with no cap
        //            hangs every tool call on a deadlock, a worse trade. the two
        //            term hooks carry the full note; see also
        //            .dream/v2026_09_12.fix.pt5s-hook-timeout-fails-open.md
        // .note = PT30S: the three checks it absorbed had 10s each; on doubt it runs all three
        //         in one window, so the window is their sum, and a slow box cannot retire all
        //         three gates within the old 10s. a clean write exits in-shell, far below it
        {
          command: asHookCommand('pretooluse.forbid-on-write'),
          timeout: 'PT30S',
          filter: { what: 'Write|Edit', when: 'before' },
        },
        // .note = PT10S, not a sum like forbid-on-write: the four Bash checks it absorbed are
        //         short syntax reads, and the chain bounds itself inside this window — each check
        //         must begin by 5s and every run ends by 8s, or the call is blocked loud. so a slow
        //         box meets a fail-closed refusal before the 10s kill could fail it open
        //         (_absorbed.chain.windows test pins begin-by < end-by < this timeout)
        {
          command: asHookCommand('pretooluse.check-permissions'),
          timeout: 'PT10S',
          filter: { what: 'Bash', when: 'before' },
        },
        {
          command: asHookCommand('pretooluse.forbid-tmp-writes'),
          timeout: 'PT10S',
          filter: { what: 'Read|Bash', when: 'before' },
        },
        {
          command: asHookCommand('pretooluse.forbid-shouted-readme'),
          timeout: 'PT10S',
          filter: { what: 'Write|Edit|Read', when: 'before' },
        },
        // .why = mechanic only, exactly like every other tool-use blocker
        //        above it (forbid-tmp-writes, forbid-shouted-readme,
        //        forbid-terms.*, check-permissions). a gate registered
        //        differently from its whole family is a surprise to the next
        //        reader and a second convention to maintain.
        //
        // .note = getRoleRegistry.test.ts asserts this BOTH ways — that the
        //         mechanic carries it, and that no other role does. the second
        //         half is what decays silently, since a copy onto another role
        //         would otherwise pass every test in the repo.
        {
          command: asHookCommand('pretooluse.forbid-cross-repo-access'),
          timeout: 'PT10S',
          filter: {
            what: 'Write|Edit|Read|NotebookEdit|Grep|Glob|Bash',
            when: 'before',
          },
        },
        {
          command: asHookCommand('pretooluse.forbid-planmode'),
          timeout: 'PT10S',
          filter: { what: 'EnterPlanMode', when: 'before' },
        },
        // .why = an unattended seat must neither move into another tree nor park
        //        on a modal that waits for a human
        {
          command: asHookCommand('pretooluse.forbid-worktree-askuser'),
          timeout: 'PT10S',
          filter: { what: 'EnterWorktree|AskUserQuestion', when: 'before' },
        },
        {
          command: asHookCommand('posttooluse.guardBorder.onWebfetch'),
          timeout: 'PT60S',
          filter: { what: 'WebFetch', when: 'after' },
        },
      ],
      onStop: [
        // .note = hands this clone each pr-watch alert `clone say` refused, then
        //         clears it; a builtin glob exits first where naught is owed, so a
        //         stop pays no process. its lock wait (10s) fits under the timeout
        {
          command: asHookCommand('stop.git-pull-watch-owed'),
          timeout: 'PT15S',
        },
        // .note = nudges a repair for a local patch that no longer applies; silent
        //         in a repo with no patch (a few file tests), and never blocks: it
        //         always exits 0. a lint onStop was dropped: 60s per stop cost too much
        {
          command: asHookCommand('stop.git-package-patch'),
          timeout: 'PT30S',
        },
      ],
    },
  },
});
