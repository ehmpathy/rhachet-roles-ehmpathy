/**
 * .what = drive one interactive claude session through a real pty, and grant
 *         one "always allow" at the first permission prompt
 * .why  = an always-allow grant only exists in an interactive session; a pty is
 *         the one way to reach it from a skill
 *
 * usage: CLAUDE_BIN=<bin> node probe.claude.settings-link.grant.js <cwd> <transcript>
 */
const fs = require('fs');
const path = require('path');
const { createRequire } = require('module');

const [cwd, transcriptPath] = process.argv.slice(2);

// load node-pty from this repo's own dependencies
const repoRoot = path.join(__dirname, '../../../..');
const pty = createRequire(path.join(repoRoot, 'package.json'))('node-pty');

// strip ansi so the step matchers read plain text
const asPlain = (text) =>
  text.replace(/\x1b\[[0-9;?]*[ -\/]*[@-~]/g, '').replace(/\x1b\][^\x07]*\x07/g, '');

// a plain session: drop every CLAUDE* var this probe inherits from its parent session
// (config dir, child-session markers), so the child neither nests nor inherits auto mode
const env = Object.fromEntries(
  Object.entries(process.env).filter(([key]) => !key.startsWith('CLAUDE')),
);

// default mode, so the first un-allowed command raises a permission prompt
const child = pty.spawn(process.env.CLAUDE_BIN, ['--permission-mode', 'default'], {
  name: 'xterm-256color',
  cols: 160,
  rows: 50,
  cwd,
  env,
});

// .note = deliberate mutation: the pty emits a stream of chunks, and each step must fire
//         once. `chunks` accumulates the stream and `done` latches each step; both live
//         only in this file, and no other code reads them until `finish` writes them out
const chunks = [];
const done = { trust: false, imports: false, prompt: false, grant: false, exit: false };
const log = (step) => chunks.push(`\n[[probe: ${step}]]\n`);

child.onData((chunk) => {
  chunks.push(chunk);
  // the tui draws spaces as cursor moves, so match on whitespace-free text
  const plain = asPlain(chunks.join('')).replace(/\s+/g, '');

  // accept the workspace trust dialog, once: "No, exit" is preselected, so step down first
  if (!done.trust && /Itrustthisfolder/i.test(plain)) {
    done.trust = true;
    log('accept trust');
    setTimeout(() => {
      child.write('\x1b[B');
      setTimeout(() => child.write('\r'), 500);
    }, 800);
    return;
  }

  // decline external CLAUDE.md imports (the fixture nests inside a repo); "No" is preselected
  const afterTrust = plain.split('[[probe:accepttrust]]').pop() || '';
  if (done.trust && !done.imports && /AllowexternalCLAUDE\.mdfileimports/i.test(afterTrust)) {
    done.imports = true;
    log('decline imports');
    setTimeout(() => child.write('\r'), 800);
    return;
  }

  // send the prompt, once the input box is ready (after trust)
  const afterDialogs = plain.split(done.imports ? '[[probe:declineimports]]' : '[[probe:accepttrust]]').pop() || '';
  if (done.trust && !done.prompt && /forshortcuts|Try"|\/effort|shift\+tab/i.test(afterDialogs)) {
    done.prompt = true;
    log('send prompt');
    setTimeout(() => {
      child.write('Run exactly this bash command, and no other: touch .probe.grant.target');
      setTimeout(() => child.write('\r'), 500);
    }, 1500);
    return;
  }

  // pick the "don't ask again" option at the permission prompt
  const afterPrompt = plain.split('[[probe:sendprompt]]').pop() || '';
  if (done.prompt && !done.grant && /don.taskagain/i.test(afterPrompt)) {
    done.grant = true;
    log('grant always-allow');
    setTimeout(() => {
      child.write('\x1b[B');
      setTimeout(() => child.write('\r'), 500);
    }, 1000);
    return;
  }

  // once the command ran, leave
  const afterGrant = plain.split('[[probe:grantalways-allow]]').pop() || '';
  if (done.grant && !done.exit && /Ran1shellcommand|Churnedfor|Brewedfor|Cookedfor/i.test(afterGrant)) {
    done.exit = true;
    log('exit');
    setTimeout(() => {
      child.write('\x03');
      setTimeout(() => child.write('\x03'), 500);
    }, 3000);
  }
});

const finish = (code) => {
  fs.writeFileSync(transcriptPath, asPlain(chunks.join('')));
  fs.writeFileSync(`${transcriptPath}.steps.json`, JSON.stringify(done, null, 2));
  process.exit(code);
};

const bound = setTimeout(() => {
  log('timeout');
  child.kill('SIGKILL');
  finish(done.grant ? 0 : 1);
}, 150_000);

child.onExit(() => {
  clearTimeout(bound);
  finish(done.grant ? 0 : 1);
});
