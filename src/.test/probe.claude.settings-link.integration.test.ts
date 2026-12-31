import { spawnSync } from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { genTempDir, given, then, useBeforeAll, when } from 'test-fns';

/**
 * .what = coverage for the repo probe skill `probe.claude.settings-link`
 * .why = the probe settles, by measurement, whether a plain claude session loads the repo's
 *        settings through the split-layout link. a probe that reports a verdict for a run
 *        that never happened would manufacture evidence, so its input guards, its failure
 *        paths, and each verdict render are pinned here
 *
 * .note = the skill lives in `.agent/repo=.this/`, which jest excludes (it holds brain-dir
 *         caches with foreign test suites), so its test lives with the repo harnesses
 * .note = a fake `claude` sits first on PATH, so no case spends a model call. it fires the
 *         fixture's marker hooks only when `.claude/settings.local.json` is reachable — the
 *         same contract the real binary was observed to hold
 */
describe('probe.claude.settings-link', () => {
  const probePath = path.join(
    __dirname,
    '../../.agent/repo=.this/role=any/skills/probe.claude.settings-link.sh',
  );

  /**
   * .what = the PATH a probe run sees
   * .note = with a fake, the fake's bin dir goes first and shadows any real claude, so the
   *         host's PATH (and the node beside a global claude) stays whole. with no fake, the
   *         dirs that hold a real claude are dropped, so the "no claude" case holds on any host
   */
  const asProbePath = (input: { bin: string }): string => {
    const hostDirs = (process.env.PATH ?? '').split(':').filter((dir) => dir !== '');
    const hasFake = fs.existsSync(path.join(input.bin, 'claude'));
    const dirs = hasFake
      ? hostDirs
      : hostDirs.filter((dir) => !fs.existsSync(path.join(dir, 'claude')));
    return [input.bin, ...dirs].join(':');
  };

  /**
   * .what = a temp git repo to run the probe from, plus a bin dir that holds a fake claude
   *         (and, where a case asks, other fake tools that shadow the real ones)
   * .note = the probe roots its evidence at `git rev-parse --show-toplevel`, so a temp repo
   *         keeps every fixture out of this repo. `outsideRepo` puts the cwd under the os
   *         temp dir instead, where no repo encloses it
   * .mock = the binaries the probe shells out to: claude in every case; node or git where a
   *         case asks, each with its own note at the declaration
   * .why = a real claude run spends a paid call and needs a login ci lacks (F12); the node and
   *        git fakes stage a fault the real tool cannot be made to raise
   * .real = the real claude was observed by hand, in the route appendix
   *         `probe.claude.settings-link.evidence.md`; `rhx probe.claude.settings-link` re-runs it
   */
  const genScene = (input: {
    claude: string | null;
    fakes?: Record<string, string>;
    outsideRepo?: boolean;
  }): { cwd: string; bin: string } => {
    const cwd = input.outsideRepo
      ? fs.mkdtempSync(path.join(os.tmpdir(), 'probe-settings-link-'))
      : genTempDir({ slug: 'probe-settings-link', git: true });
    const bin = path.join(cwd, '.bin');
    fs.mkdirSync(bin, { recursive: true });
    const tools: Record<string, string> = {
      ...(input.claude === null ? {} : { claude: input.claude }),
      ...(input.fakes ?? {}),
    };
    Object.entries(tools).forEach(([name, body]) => {
      const fake = path.join(bin, name);
      fs.writeFileSync(fake, `#!/usr/bin/env bash\n${body}\n`);
      fs.chmodSync(fake, 0o755);
    });
    return { cwd, bin };
  };

  // the host's real git, so a fake git can pass every call it does not mean to break
  const gitReal = spawnSync('bash', ['-c', 'type -P git'], {
    encoding: 'utf-8',
  }).stdout.trim();

  const runProbe = (input: {
    scene: { cwd: string; bin: string };
    args: string[];
  }): { stdout: string; stderr: string; exitCode: number } => {
    const result = spawnSync('bash', [probePath, ...input.args], {
      cwd: input.scene.cwd,
      encoding: 'utf-8',
      env: { ...process.env, PATH: asProbePath({ bin: input.scene.bin }) },
      timeout: 60_000,
    });
    return {
      stdout: result.stdout ?? '',
      stderr: result.stderr ?? '',
      exitCode: result.status ?? 1,
    };
  };

  /**
   * .what = mask the per-run temp repo and the stamped evidence dir, so a snapshot holds
   *         no host or clock detail
   */
  const asSnapshotSafe = (input: { text: string; cwd: string }): string =>
    input.text
      .split(fs.realpathSync(input.cwd)) // git names the repo root by its real path
      .join('<repo>')
      .split(input.cwd)
      .join('<repo>')
      .replace(
        /probe\.claude\.settings-link\/\d{8}T\d{6}Z\.([a-z-]+)\.\d+/g,
        'probe.claude.settings-link/<stamp>.$1.<pid>',
      )
      // mkdir words its cause per locale and coreutils version, with locale-bound quotes
      .replace(/mkdir: [^\n]*/g, '<os error>')
      // git words its fatal causes per release and locale; each case asserts the raw cause apart
      .replace(/fatal: [^\n]*/g, '<git error>');

  /**
   * .what = both streams of one run, masked, as one snapshot
   * .why = the probe prints each refusal and malfunction to stdout and stderr both, so a
   *        snapshot of stdout alone would let the stderr render drift unseen
   */
  const asStreamsSafe = (input: {
    res: { stdout: string; stderr: string };
    cwd: string;
  }): string =>
    [
      '---stdout---',
      asSnapshotSafe({ text: input.res.stdout, cwd: input.cwd }),
      '---stderr---',
      asSnapshotSafe({ text: input.res.stderr, cwd: input.cwd }),
    ].join('\n');

  /**
   * .mock = claude cli
   * .why = a real run spends a paid claude call and needs a login that ci lacks
   * .real = the hand run of the real binary, recorded in the route appendix
   *         `probe.claude.settings-link.evidence.md`
   */
  const FAKE_CLAUDE_HONORS_LINK = [
    '# fires the repo hooks only when settings.local.json is reachable',
    'if [[ -e .claude/settings.local.json ]]; then',
    '  touch .probe.marker.sessionstart .probe.marker.userpromptsubmit',
    'fi',
    'echo ok',
  ].join('\n');

  /**
   * .what = a fake interactive claude that plays the four screens the pty driver waits for:
   *         the trust dialog, the input box, the permission prompt, and the ran notice
   * .why = the grant verdicts are only reached after the driver picks "don't ask again";
   *        this fake lets each verdict run end to end with no model call
   * .note = `save` is what the fake does with the grant once picked:
   *         - write: write settings.local.json in place (follows a link, if one is there)
   *         - replace: remove settings.local.json, then write a real file
   *         - refuse: name a refused save, as the real binary does on a linked .claude dir
   *         - none: drop the grant on the floor
   * .mock = claude cli, interactive
   * .why = a real drive spends a paid claude call and needs a login that ci lacks
   * .real = the hand run of the real binary, recorded in the route appendix
   *         `probe.claude.settings-link.evidence.md`
   */
  const asFakeClaudeGrant = (input: {
    save: 'write' | 'replace' | 'refuse' | 'none';
  }): string => {
    const grantJson = `'{"permissions":{"allow":["Bash(touch .probe.grant.target)"]}}'`;
    const saveLines: Record<typeof input.save, string[]> = {
      write: [`printf '%s\\n' ${grantJson} > .claude/settings.local.json`],
      replace: [
        'rm -f .claude/settings.local.json',
        `printf '%s\\n' ${grantJson} > .claude/settings.local.json`,
      ],
      refuse: [`echo "Couldn't save this change"`],
      none: [],
    };
    return [
      `echo '1. No, exit  2. Yes, I trust this folder'`,
      'read -r _',
      `echo '? for shortcuts'`,
      'read -r _',
      `echo "Bash command: touch .probe.grant.target"`,
      `echo "1. Yes  2. Yes, and don't ask again  3. No"`,
      'read -r _',
      ...saveLines[input.save],
      `echo 'Ran 1 shell command'`,
      'sleep 5',
    ].join('\n');
  };

  given('[case1] bad input', () => {
    const scene = useBeforeAll(async () => genScene({ claude: 'echo ok' }));

    when('[t0] --help is asked', () => {
      const res = useBeforeAll(async () => runProbe({ scene, args: ['--help'] }));

      then('it prints its usage in the paved form, exit 0', () => {
        expect(res.exitCode).toBe(0);
        expect(res.stdout).toContain('🐚 probe.claude.settings-link --help');
        expect(res.stdout).toContain('│  ├─ rhx probe.claude.settings-link --what plain-session');
        expect(res.stdout).toContain('│  ├─ plain-session = 2, the link run and the control');
        expect(res.stdout).toContain('--what plain-session');
        expect(res.stdout).not.toContain('.sh');
      });

      then('the usage matches snapshot', () => {
        expect(asStreamsSafe({ res, cwd: scene.cwd })).toMatchSnapshot();
      });
    });

    when('[t1] --what arrives with no value', () => {
      const res = useBeforeAll(async () => runProbe({ scene, args: ['--what'] }));

      then('it refuses on both streams, exit 2 (no loop on a short shift)', () => {
        expect(res.exitCode).toBe(2);
        expect(res.stdout).toContain('✋ ConstraintError: --what needs a value');
        expect(res.stderr).toContain('✋ ConstraintError: --what needs a value');
      });

      then('the refusal matches snapshot', () => {
        expect(asStreamsSafe({ res, cwd: scene.cwd })).toMatchSnapshot();
      });
    });

    when('[t2] --what names no known mode', () => {
      const res = useBeforeAll(async () =>
        runProbe({ scene, args: ['--what', 'reef'] }),
      );

      then('it refuses, exit 2', () => {
        expect(res.exitCode).toBe(2);
        expect(res.stdout).toContain(
          '✋ ConstraintError: --what must be plain-session, grant, or grant-nolink',
        );
      });

      then('the refusal matches snapshot', () => {
        expect(asStreamsSafe({ res, cwd: scene.cwd })).toMatchSnapshot();
      });
    });

    when('[t3] an unknown option is passed', () => {
      const res = useBeforeAll(async () =>
        runProbe({ scene, args: ['--tide', 'high'] }),
      );

      then('it refuses on both streams, exit 2', () => {
        expect(res.exitCode).toBe(2);
        expect(res.stderr).toContain('✋ ConstraintError: unknown option: --tide');
      });

      then('the refusal matches snapshot', () => {
        expect(asStreamsSafe({ res, cwd: scene.cwd })).toMatchSnapshot();
      });
    });

    ['--skill', '--repo', '--role'].forEach((flag, index) =>
      when(`[t${index + 4}] the rhachet flag ${flag} arrives with no value`, () => {
        const res = useBeforeAll(async () => runProbe({ scene, args: [flag] }));

        then(`it refuses with the ${flag} name, exit 2`, () => {
          expect(res.exitCode).toBe(2);
          expect(res.stdout).toContain(`✋ ConstraintError: ${flag} needs a value`);
          expect(res.stderr).toContain(`✋ ConstraintError: ${flag} needs a value`);
        });

        then('the refusal matches snapshot', () => {
          expect(asStreamsSafe({ res, cwd: scene.cwd })).toMatchSnapshot();
        });
      }),
    );
  });

  given('[case2] no claude binary on PATH', () => {
    when('[t0] the plain-session probe runs', () => {
      const scene = useBeforeAll(async () => genScene({ claude: null }));
      const res = useBeforeAll(async () =>
        runProbe({ scene, args: ['--what', 'plain-session'] }),
      );

      then('it is a malfunction on both streams, exit 1', () => {
        expect(res.exitCode).toBe(1);
        expect(res.stdout).toContain('💥 MalfunctionError: no claude binary on PATH');
        expect(res.stderr).toContain('💥 MalfunctionError: no claude binary on PATH');
      });

      then('the malfunction matches snapshot', () => {
        expect(asStreamsSafe({ res, cwd: scene.cwd })).toMatchSnapshot();
      });
    });
  });

  given('[case3] a claude that loads settings through the link', () => {
    when('[t0] the plain-session probe runs', () => {
      const scene = useBeforeAll(async () =>
        genScene({ claude: FAKE_CLAUDE_HONORS_LINK }),
      );
      const res = useBeforeAll(async () =>
        runProbe({ scene, args: ['--what', 'plain-session'] }),
      );

      then('the link run fires both hooks, the control fires none, exit 0', () => {
        expect(res.exitCode).toBe(0);
        expect(res.stdout).toContain(
          'verdict: a plain session loads repo settings through the link',
        );
      });

      then('the render matches snapshot', () => {
        expect(asStreamsSafe({ res, cwd: scene.cwd })).toMatchSnapshot();
      });
    });
  });

  given('[case4] a claude that runs but loads no repo settings', () => {
    when('[t0] the plain-session probe runs', () => {
      const scene = useBeforeAll(async () => genScene({ claude: 'echo ok' }));
      const res = useBeforeAll(async () =>
        runProbe({ scene, args: ['--what', 'plain-session'] }),
      );

      then('both runs succeed with no hook, so the verdict is a negative, exit 0', () => {
        expect(res.exitCode).toBe(0);
        expect(res.stdout).toContain(
          'verdict: a plain session does not load repo settings through the link',
        );
      });

      then('the render matches snapshot', () => {
        expect(asStreamsSafe({ res, cwd: scene.cwd })).toMatchSnapshot();
      });
    });
  });

  given('[case4b] a claude that fires the repo hooks with or without the link', () => {
    when('[t0] the plain-session probe runs', () => {
      const scene = useBeforeAll(async () =>
        genScene({
          claude: 'touch .probe.marker.sessionstart .probe.marker.userpromptsubmit\necho ok',
        }),
      );
      const res = useBeforeAll(async () =>
        runProbe({ scene, args: ['--what', 'plain-session'] }),
      );

      then('the control fired too, so the verdict is inconclusive, exit 0', () => {
        expect(res.exitCode).toBe(0);
        expect(res.stdout).toContain(
          'verdict: inconclusive, since the control fired too; see evidence',
        );
      });

      then('the render matches snapshot', () => {
        expect(asStreamsSafe({ res, cwd: scene.cwd })).toMatchSnapshot();
      });
    });
  });

  given('[case5] a claude whose run fails', () => {
    when('[t0] the plain-session probe runs', () => {
      const scene = useBeforeAll(async () =>
        genScene({ claude: "echo 'not logged in' >&2\nexit 1" }),
      );
      const res = useBeforeAll(async () =>
        runProbe({ scene, args: ['--what', 'plain-session'] }),
      );

      then('it is a malfunction with the run tail, never a verdict, exit 1', () => {
        expect(res.exitCode).toBe(1);
        expect(res.stdout).toContain(
          '💥 MalfunctionError: claude exited 1 on the link run; the probe observed naught',
        );
        expect(res.stdout).toContain('not logged in');
        expect(res.stdout).not.toContain('verdict:');
        expect(res.stderr).toContain('💥 MalfunctionError');
      });

      then('the malfunction matches snapshot', () => {
        expect(asStreamsSafe({ res, cwd: scene.cwd })).toMatchSnapshot();
      });
    });
  });

  given('[case5b] a claude whose no-link run fails after the link run succeeds', () => {
    when('[t0] the plain-session probe runs', () => {
      const scene = useBeforeAll(async () =>
        genScene({
          claude: [
            'if [[ -e .claude/settings.local.json ]]; then echo ok; exit 0; fi',
            "echo 'rate limited' >&2",
            'exit 1',
          ].join('\n'),
        }),
      );
      const res = useBeforeAll(async () =>
        runProbe({ scene, args: ['--what', 'plain-session'] }),
      );

      then('the malfunction names the no-link run, never a verdict, exit 1', () => {
        expect(res.exitCode).toBe(1);
        expect(res.stdout).toContain(
          '💥 MalfunctionError: claude exited 1 on the no-link run; the probe observed naught',
        );
        expect(res.stdout).toContain('rate limited');
        expect(res.stdout).not.toContain('verdict:');
      });

      then('the malfunction matches snapshot', () => {
        expect(asStreamsSafe({ res, cwd: scene.cwd })).toMatchSnapshot();
      });
    });
  });

  given('[case13b] a git that fails for a cause other than no repo', () => {
    when('[t0] the plain-session probe runs', () => {
      const scene = useBeforeAll(async () =>
        genScene({
          claude: 'echo ok',
          fakes: {
            // .mock = git rev-parse
            // .why = a real git cannot be made to fail rev-parse for a cause other than no repo
            // .real = every other git call passes through to the host git
            git: [
              'if [[ "$1" == "rev-parse" ]]; then echo "fatal: detected dubious ownership" >&2; exit 128; fi',
              `exec ${gitReal} "$@"`,
            ].join('\n'),
          },
        }),
      );
      const res = useBeforeAll(async () =>
        runProbe({ scene, args: ['--what', 'plain-session'] }),
      );

      then('it is a malfunction that names the real cause, not a constraint, exit 1', () => {
        // clamp: git's stderr was once dropped, so every git failure read as "not inside a git repo"
        expect(res.exitCode).toBe(1);
        expect(res.stdout).toContain(
          '💥 MalfunctionError: git could not name the repo root: fatal: detected dubious ownership',
        );
        expect(res.stdout).not.toContain('not inside a git repo');
      });

      then('the malfunction matches snapshot', () => {
        expect(asStreamsSafe({ res, cwd: scene.cwd })).toMatchSnapshot();
      });
    });
  });

  given('[case4c] a claude whose link run fires only the SessionStart hook', () => {
    when('[t0] the plain-session probe runs', () => {
      const scene = useBeforeAll(async () =>
        genScene({
          claude: [
            'if [[ -e .claude/settings.local.json ]]; then',
            '  touch .probe.marker.sessionstart',
            'fi',
            'echo ok',
          ].join('\n'),
        }),
      );
      const res = useBeforeAll(async () =>
        runProbe({ scene, args: ['--what', 'plain-session'] }),
      );

      then('the hooks split, so no verdict claims a load, exit 0', () => {
        // clamp: the verdict once read the prompt hook alone, so it could state "does not
        //        load" right under a line that said the SessionStart hook fired
        expect(res.exitCode).toBe(0);
        expect(res.stdout).toContain(
          'verdict: inconclusive, since one hook fired and the other did not; see evidence',
        );
      });

      then('the render matches snapshot', () => {
        expect(asStreamsSafe({ res, cwd: scene.cwd })).toMatchSnapshot();
      });
    });
  });

  given('[case4d] a claude that fires the repo hooks only without the link', () => {
    when('[t0] the plain-session probe runs', () => {
      const scene = useBeforeAll(async () =>
        genScene({
          claude: [
            'if [[ ! -e .claude/settings.local.json ]]; then',
            '  touch .probe.marker.sessionstart .probe.marker.userpromptsubmit',
            'fi',
            'echo ok',
          ].join('\n'),
        }),
      );
      const res = useBeforeAll(async () =>
        runProbe({ scene, args: ['--what', 'plain-session'] }),
      );

      then('the runs disagree, and the verdict says which fired, exit 0', () => {
        // clamp: this pair once fell to the "control fired too" arm, which claimed both fired
        expect(res.exitCode).toBe(0);
        expect(res.stdout).toContain(
          'verdict: inconclusive, since the control fired while the link run did not; see evidence',
        );
      });

      then('the render matches snapshot', () => {
        expect(asStreamsSafe({ res, cwd: scene.cwd })).toMatchSnapshot();
      });
    });
  });

  given('[case13] a cwd that no git repo encloses', () => {
    when('[t0] the plain-session probe runs', () => {
      const scene = useBeforeAll(async () =>
        genScene({ claude: 'echo ok', outsideRepo: true }),
      );
      const res = useBeforeAll(async () =>
        runProbe({ scene, args: ['--what', 'plain-session'] }),
      );

      then('it refuses on both streams before any fixture, exit 2', () => {
        expect(res.exitCode).toBe(2);
        expect(res.stdout).toContain('✋ ConstraintError: not inside a git repo');
        expect(res.stderr).toContain('✋ ConstraintError: not inside a git repo');
      });

      then('the refusal matches snapshot', () => {
        expect(asStreamsSafe({ res, cwd: scene.cwd })).toMatchSnapshot();
      });
    });
  });

  given('[case14] a .temp/ the probe cannot write', () => {
    const scene = useBeforeAll(async () => {
      const made = genScene({ claude: 'echo ok' });
      const evidenceParent = path.join(made.cwd, '.temp', 'probe.claude.settings-link');
      fs.mkdirSync(evidenceParent, { recursive: true });
      fs.chmodSync(evidenceParent, 0o555);
      return { ...made, evidenceParent };
    });
    afterAll(() => fs.chmodSync(scene.evidenceParent, 0o755));

    when('[t0] the plain-session probe runs', () => {
      const res = useBeforeAll(async () =>
        runProbe({ scene, args: ['--what', 'plain-session'] }),
      );

      then('the malfunction names the real mkdir cause, exit 1', () => {
        expect(res.exitCode).toBe(1);
        expect(res.stdout).toContain(
          '💥 MalfunctionError: could not create the evidence dir at .temp/probe.claude.settings-link/',
        );
        expect(res.stdout).toContain('Permission denied');
        expect(res.stdout).not.toContain('verdict:');
      });

      then('the malfunction matches snapshot', () => {
        expect(asStreamsSafe({ res, cwd: scene.cwd })).toMatchSnapshot();
      });
    });
  });

  given('[case15] a pty driver that dies before it writes a transcript', () => {
    when('[t0] the grant probe runs', () => {
      const scene = useBeforeAll(async () =>
        // .mock = node, for the pty driver
        // .why = a real node-pty load cannot be made to die before the transcript opens
        // .real = case6 and the grant cases run the real driver under the real node
        genScene({ claude: 'echo ok', fakes: { node: 'exit 1' } }),
      );
      const res = useBeforeAll(async () =>
        runProbe({ scene, args: ['--what', 'grant'] }),
      );

      then('the malfunction says no transcript and points at node-pty, exit 1', () => {
        expect(res.exitCode).toBe(1);
        expect(res.stdout).toContain(
          '💥 MalfunctionError: the pty driver wrote no transcript (exit 1)',
        );
        expect(res.stdout).toContain(
          "check that node-pty sits in this repo's deps and node can load it, then rerun",
        );
        expect(res.stdout).not.toContain('verdict:');
      });

      then('the malfunction matches snapshot', () => {
        expect(asStreamsSafe({ res, cwd: scene.cwd })).toMatchSnapshot();
      });
    });
  });

  given('[case16] a fixture step that fails', () => {
    when('[t0] the plain-session probe runs', () => {
      const scene = useBeforeAll(async () =>
        genScene({
          claude: 'echo ok',
          fakes: {
            // .mock = git -C <dir> init, the fixture step
            // .why = a real git init in a fresh temp dir cannot be made to fail
            // .real = every other git call passes through to the host git
            git: [
              'if [[ "$1" == "-C" ]]; then echo "fatal: init refused" >&2; exit 1; fi',
              `exec ${gitReal} "$@"`,
            ].join('\n'),
          },
        }),
      );
      const res = useBeforeAll(async () =>
        runProbe({ scene, args: ['--what', 'plain-session'] }),
      );

      then('the trap names the failed step as a malfunction, never a verdict, exit 1', () => {
        expect(res.exitCode).toBe(1);
        // the step reads in words: no line offset, no raw shell text
        expect(res.stdout).toContain(
          '💥 MalfunctionError: a probe step failed: build the link fixture',
        );
        expect(res.stdout).not.toMatch(/line \d+/);
        expect(res.stdout).not.toContain('init -q');
        expect(res.stderr).toContain('fatal: init refused');
        expect(res.stdout).not.toContain('verdict:');
        expect(res.stderr).toContain('💥 MalfunctionError: a probe step failed');
      });

      then('the malfunction matches snapshot', () => {
        expect(asStreamsSafe({ res, cwd: scene.cwd })).toMatchSnapshot();
      });
    });
  });

  given('[case6] a claude that exits before any prompt', () => {
    when('[t0] the grant probe runs', () => {
      const scene = useBeforeAll(async () => genScene({ claude: 'exit 0' }));
      const res = useBeforeAll(async () =>
        runProbe({ scene, args: ['--what', 'grant'] }),
      );

      then('the drive reached no prompt, so it is a malfunction, never a verdict, exit 1', () => {
        expect(res.exitCode).toBe(1);
        expect(res.stdout).toContain(
          '💥 MalfunctionError: the pty driver exited 1 before it picked always-allow',
        );
        expect(res.stdout).not.toContain('verdict:');
      });

      then('the evidence names the steps in words, never a json dump', () => {
        expect(res.stdout).toContain('steps reached: none');
        expect(res.stdout).toContain('stopped at: trust');
        expect(res.stdout).not.toContain('{"');
      });

      then('the malfunction matches snapshot', () => {
        expect(asStreamsSafe({ res, cwd: scene.cwd })).toMatchSnapshot();
      });
    });
  });

  given('[case18] a pty driver that gets partway, then stops', () => {
    when('[t0] the grant probe runs', () => {
      const scene = useBeforeAll(async () =>
        genScene({
          claude: 'echo ok',
          // .mock = node, for the pty driver
          // .why = a real drive that stops partway needs a claude that hangs mid-screen
          // .real = case6 runs the real driver, which stops at the first step
          fakes: {
            node: [
              'echo "drive stalled at the prompt" > "$3"',
              `echo '{"trust":true,"imports":true,"prompt":false,"grant":false,"exit":false}' > "$3.steps.json"`,
              'exit 1',
            ].join('\n'),
          },
        }),
      );
      const res = useBeforeAll(async () =>
        runProbe({ scene, args: ['--what', 'grant'] }),
      );

      then('the evidence lists the steps it reached, then the one it stopped at, exit 1', () => {
        expect(res.exitCode).toBe(1);
        expect(res.stdout).toContain('steps reached: trust, imports');
        expect(res.stdout).toContain('stopped at: prompt');
        expect(res.stdout).not.toContain('verdict:');
      });

      then('the malfunction matches snapshot', () => {
        expect(asStreamsSafe({ res, cwd: scene.cwd })).toMatchSnapshot();
      });
    });
  });

  given('[case17] a pty driver that writes a transcript but no steps file', () => {
    when('[t0] the grant probe runs', () => {
      const scene = useBeforeAll(async () =>
        genScene({
          claude: 'echo ok',
          // .mock = node, for the pty driver
          // .why = the real driver always writes its steps file, so its absence must be staged
          // .real = case6 runs the real driver, which writes one
          fakes: { node: 'echo "drive died early" > "$3"\nexit 1' },
        }),
      );
      const res = useBeforeAll(async () =>
        runProbe({ scene, args: ['--what', 'grant'] }),
      );

      then('the evidence says there is no steps file, never a verdict, exit 1', () => {
        expect(res.exitCode).toBe(1);
        expect(res.stdout).toContain('drive died early');
        expect(res.stdout).toContain('steps: no steps file');
        expect(res.stdout).not.toContain('verdict:');
      });

      then('the malfunction matches snapshot', () => {
        expect(asStreamsSafe({ res, cwd: scene.cwd })).toMatchSnapshot();
      });
    });
  });

  /**
   * .what = each grant verdict, reached end to end through the pty driver
   * .note = the rows are the verdict table: one mode × one fake save → one verdict
   */
  const GRANT_CASES: {
    label: string;
    what: 'grant' | 'grant-nolink';
    save: 'write' | 'replace' | 'refuse' | 'none';
    verdict: string;
  }[] = [
    {
      label: '[case7] a claude that writes the grant in place, through the link',
      what: 'grant',
      save: 'write',
      verdict: 'the grant writes through the link, into settings.of.repo.json',
    },
    {
      label: '[case8] a claude that replaces the link with a real file',
      what: 'grant',
      save: 'replace',
      verdict: 'the grant replaces the link with a real file',
    },
    {
      label: '[case9] a claude that refuses to save the grant through the link',
      what: 'grant',
      save: 'refuse',
      verdict:
        'claude refuses to save the grant through the link; the link stays, the grant is session-only',
    },
    {
      label: '[case10] the no-link control, where claude saves to a real file',
      what: 'grant-nolink',
      save: 'write',
      verdict: 'with no link, the grant saves to a real settings.local.json',
    },
    {
      label: '[case11] the no-link control, where claude still refuses the save',
      what: 'grant-nolink',
      save: 'refuse',
      verdict:
        'even with no link, claude refuses the save, so the linked .claude dir is the cause',
    },
    {
      label: '[case12] a claude that drops the grant with no word',
      what: 'grant',
      save: 'none',
      verdict: 'inconclusive, since no grant landed; see transcript',
    },
  ];

  GRANT_CASES.map((thisCase) =>
    given(thisCase.label, () => {
      when(`[t0] the ${thisCase.what} probe runs`, () => {
        const scene = useBeforeAll(async () =>
          genScene({ claude: asFakeClaudeGrant({ save: thisCase.save }) }),
        );
        const res = useBeforeAll(async () =>
          runProbe({ scene, args: ['--what', thisCase.what] }),
        );

        then('it renders the verdict for what the session left behind, exit 0', () => {
          expect(res.exitCode).toBe(0);
          expect(res.stdout).toContain(`verdict: ${thisCase.verdict}`);
        });

        then('the render matches snapshot', () => {
          expect(asStreamsSafe({ res, cwd: scene.cwd })).toMatchSnapshot();
        });
      });
    }),
  );
});
