import { spawnSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import { genTempDir, given, then, useThen, when } from 'test-fns';

/**
 * .what = integration tests for the repo's own lift.files.from.repo skill
 * .why  = the skill lives under .agent/repo=.this/, which jest does not walk;
 *         this suite spawns it by path against a real peer git repo in a temp HOME
 */
describe('lift.files.from.repo.sh', () => {
  const skillPath = path.join(
    __dirname,
    '../../../.agent/repo=.this/role=any/skills/lift.files.from.repo.sh',
  );
  const specMechanic = '.agent/repo=.mods/role=mechanic/boot.yml';
  const specBroken = '.agent/repo=.mods/role=broken/boot.yml';

  const bootMechanic = [
    'briefs:',
    '  say:',
    '    - briefs/rule.require.wave-check.md',
    '    - briefs/rule.forbid.rip-current.md',
    '  ref:',
    '    - readme.md # outside briefs/ and skills/',
    '  not:',
    '    - briefs/rule.forbid.rip-current.demo=reef-break.md',
    'skills:',
    '  - skills/surf.sh',
    '',
  ].join('\n');
  const bootBroken = ['briefs:', '  say:', '    - briefs/absent.md', ''].join(
    '\n',
  );

  /**
   * .what = run git in a dir, with a fixture identity, and fail loud on error
   * .why  = the peer repo is built for real; a failed git step must stop the case
   */
  const runGit = (input: { cwd: string; args: string[] }): string => {
    const result = spawnSync(
      'git',
      [
        '-c',
        'user.name=Test Human',
        '-c',
        'user.email=human@test.com',
        ...input.args,
      ],
      { cwd: input.cwd, encoding: 'utf-8' },
    );
    if (result.status !== 0)
      throw new Error(`git ${input.args.join(' ')} failed: ${result.stderr}`);
    return result.stdout.trim();
  };

  /**
   * .what = a temp HOME with a peer repo at git/fake-org/reef-mods, one commit
   * .why  = the skill reads the clone at $HOME/git/<org>/<repo>; the files are the input contract
   */
  const genPeerHome = (): { homeDir: string; sha: string } => {
    const homeDir = genTempDir({ slug: 'lift-files-home' });
    const repoDir = path.join(homeDir, 'git/fake-org/reef-mods');
    const files: Record<string, string> = {
      [specMechanic]: bootMechanic,
      [specBroken]: bootBroken,
      '.agent/repo=.mods/role=mechanic/briefs/rule.require.wave-check.md':
        '# rule.require.wave-check\n\ncheck the swell before you paddle out\n',
      '.agent/repo=.mods/role=mechanic/briefs/rule.require.wave-check.md.min':
        'check the swell first\n',
      '.agent/repo=.mods/role=mechanic/briefs/rule.forbid.rip-current.md':
        '# rule.forbid.rip-current\n\nnever paddle into a rip\n',
      '.agent/repo=.mods/role=mechanic/skills/surf.sh':
        '#!/usr/bin/env bash\necho "cowabunga"\n',
    };
    for (const [rel, content] of Object.entries(files)) {
      fs.mkdirSync(path.dirname(path.join(repoDir, rel)), { recursive: true });
      fs.writeFileSync(path.join(repoDir, rel), content);
    }
    fs.chmodSync(
      path.join(repoDir, '.agent/repo=.mods/role=mechanic/skills/surf.sh'),
      '755',
    );
    runGit({ cwd: repoDir, args: ['init', '-q'] });
    runGit({ cwd: repoDir, args: ['add', '-A'] });
    runGit({ cwd: repoDir, args: ['commit', '-q', '-m', 'mods'] });
    return {
      homeDir,
      sha: runGit({ cwd: repoDir, args: ['rev-parse', 'HEAD'] }),
    };
  };

  /**
   * .what = run the skill in a target git repo, with HOME set to the peer home
   * .why  = each case owns its target repo, so writes never cross cases
   */
  const runLift = (input: {
    homeDir: string;
    targetDir: string;
    args: string[];
  }): { stdout: string; stderr: string; exitCode: number } => {
    // drop BASH_ENV: a host rc file it names can redefine commands the skill calls
    const envHermetic = Object.fromEntries(
      Object.entries(process.env).filter(([key]) => key !== 'BASH_ENV'),
    );
    const result = spawnSync('bash', [skillPath, ...input.args], {
      cwd: input.targetDir,
      encoding: 'utf-8',
      stdio: ['pipe', 'pipe', 'pipe'],
      env: { ...envHermetic, HOME: input.homeDir },
    });
    return {
      stdout: result.stdout ?? '',
      stderr: result.stderr ?? '',
      exitCode: result.status ?? 1,
    };
  };

  /**
   * .what = replace the commit sha and the temp HOME with stable placeholders
   * .why  = both vary with the clock; every other byte stays under the snapshot
   */
  const asStdoutShaMasked = (input: {
    stdout: string;
    sha: string;
    homeDir?: string;
  }): string => {
    const shaMasked = input.stdout
      .split(input.sha)
      .join('<sha.full>')
      .split(input.sha.slice(0, 7))
      .join('<sha>');
    if (!input.homeDir) return shaMasked;
    return shaMasked.split(input.homeDir).join('<home>');
  };

  /**
   * .what = the args every case shares: the peer repo, the pinned sha, the spec, the target dir
   * .why  = each case adds only its own mode and flags
   */
  const argsBase = (input: { sha: string; spec?: string }): string[] => [
    '--from',
    'fake-org/reef-mods',
    '--ref',
    input.sha,
    '--spec',
    input.spec ?? specMechanic,
    '--into',
    'roles/mechanic',
  ];

  /**
   * .what = the args with one flag and its value dropped
   * .why  = a refusal case for an absent required flag
   */
  const asArgsWithout = (input: { args: string[]; flag: string }): string[] =>
    input.args.filter(
      (arg, index, all) => arg !== input.flag && all[index - 1] !== input.flag,
    );

  /**
   * .what = the args with one flag's value swapped
   * .why  = a refusal case for a flag with a bad value
   */
  const asArgsWith = (input: {
    args: string[];
    flag: string;
    value: string;
  }): string[] => {
    const at = input.args.indexOf(input.flag);
    return [
      ...input.args.slice(0, at + 1),
      input.value,
      ...input.args.slice(at + 2),
    ];
  };

  given('[case1] a peer repo whose spec names three files and a twin', () => {
    when('[t0] the lift runs in plan mode', () => {
      const result = useThen('it runs', async () => {
        const peer = genPeerHome();
        const targetDir = genTempDir({ slug: 'lift-files-target', git: true });
        return {
          ...peer,
          targetDir,
          ...runLift({ ...peer, targetDir, args: argsBase(peer) }),
        };
      });

      then(
        'exit 0; every file and the twin are listed; the readme is named as not lifted; naught is written',
        () => {
          expect(result.exitCode).toBe(0);
          expect(result.stdout).toContain('files: 4 (incl. 1 .min twin)');
          expect(result.stdout).toContain(
            '+ briefs/rule.require.wave-check.md.min',
          );
          expect(result.stdout).toContain(
            'not lifted, outside briefs/ and skills/: readme.md',
          );
          expect(result.stdout).toContain('not lifted, under not: 1 item');
          expect(result.stdout).not.toContain('demo=reef-break');
          expect(fs.existsSync(path.join(result.targetDir, 'roles'))).toBe(
            false,
          );
          expect(asStdoutShaMasked(result)).toMatchSnapshot();
        },
      );
    });

    when('[t1] the lift applies, then verifies', () => {
      const result = useThen('it runs', async () => {
        const peer = genPeerHome();
        const targetDir = genTempDir({ slug: 'lift-files-target', git: true });
        const apply = runLift({
          ...peer,
          targetDir,
          args: [...argsBase(peer), '--mode', 'apply'],
        });
        const verify = runLift({
          ...peer,
          targetDir,
          args: [...argsBase(peer), '--mode', 'verify'],
        });
        return { ...peer, targetDir, apply, verify };
      });

      then(
        'apply exits 0; each file lands byte for byte; the skill keeps its exec bit',
        () => {
          expect(result.apply.exitCode).toBe(0);
          expect(result.apply.stdout).toContain(
            'written: 4 (incl. 1 .min twin)',
          );
          expect(result.apply.stdout).toContain('matched by sha256: 4 of 4');
          expect(
            fs.readFileSync(
              path.join(
                result.targetDir,
                'roles/mechanic/briefs/rule.require.wave-check.md.min',
              ),
              'utf-8',
            ),
          ).toEqual('check the swell first\n');
          const mode = fs.statSync(
            path.join(result.targetDir, 'roles/mechanic/skills/surf.sh'),
          ).mode;
          expect(mode & 0o111).not.toBe(0);
          expect(
            asStdoutShaMasked({
              stdout: result.apply.stdout,
              sha: result.sha,
              homeDir: result.homeDir,
            }),
          ).toMatchSnapshot();
        },
      );
      then('verify exits 0 and writes naught', () => {
        expect(result.verify.exitCode).toBe(0);
        expect(result.verify.stdout).toContain('matched by sha256: 4 of 4');
        expect(result.verify.stdout).not.toContain('written:');
        expect(
          asStdoutShaMasked({
            stdout: result.verify.stdout,
            sha: result.sha,
            homeDir: result.homeDir,
          }),
        ).toMatchSnapshot();
      });
    });

    when('[t2] a --wout names a .md whose .md.min twin rides with it', () => {
      const result = useThen('it runs', async () => {
        const peer = genPeerHome();
        const targetDir = genTempDir({ slug: 'lift-files-target', git: true });
        return {
          ...peer,
          targetDir,
          ...runLift({
            ...peer,
            targetDir,
            args: [
              ...argsBase(peer),
              '--wout',
              'briefs/rule.require.wave-check.md',
              '--mode',
              'apply',
            ],
          }),
        };
      });

      then('exit 0; the .md and its twin both stay out; the rest land', () => {
        expect(result.exitCode).toBe(0);
        expect(result.stdout).toContain('written: 2 (incl. 0 .min twins)');
        const briefsDir = path.join(result.targetDir, 'roles/mechanic/briefs');
        expect(
          fs.existsSync(path.join(briefsDir, 'rule.require.wave-check.md')),
        ).toBe(false);
        expect(
          fs.existsSync(path.join(briefsDir, 'rule.require.wave-check.md.min')),
        ).toBe(false);
        expect(
          fs.existsSync(path.join(briefsDir, 'rule.forbid.rip-current.md')),
        ).toBe(true);
        expect(asStdoutShaMasked(result)).toMatchSnapshot();
      });
    });
  });

  given('[case2] a lifted copy that drifted from the source', () => {
    when('[t0] the lift verifies, then shows the diff', () => {
      const result = useThen('it runs', async () => {
        const peer = genPeerHome();
        const targetDir = genTempDir({ slug: 'lift-files-target', git: true });
        runLift({
          ...peer,
          targetDir,
          args: [...argsBase(peer), '--mode', 'apply'],
        });
        fs.writeFileSync(
          path.join(
            targetDir,
            'roles/mechanic/briefs/rule.forbid.rip-current.md',
          ),
          '# rule.forbid.rip-current\n\nnever paddle into a big rip\n',
        );
        const verify = runLift({
          ...peer,
          targetDir,
          args: [...argsBase(peer), '--mode', 'verify'],
        });
        const diff = runLift({
          ...peer,
          targetDir,
          args: [...argsBase(peer), '--mode', 'diff'],
        });
        return { ...peer, targetDir, verify, diff };
      });

      then(
        'verify exits 2; the drift block names the file, each hash on its own line, the diff read, and the one-file fix, on both streams',
        () => {
          expect(result.verify.exitCode).toBe(2);
          // the read comes before the overwrite: a drift may be a deviation the lifter meant
          expect(result.verify.stdout).toMatch(
            /--mode diff\n[\s\S]*--mode apply/,
          );
          expect(result.verify.stdout).toContain(
            '1 file drifted from the source',
          );
          expect(result.verify.stdout).toContain(
            '├─ briefs/rule.forbid.rip-current.md',
          );
          expect(result.verify.stdout).toMatch(
            /source: [0-9a-f]{8}…[0-9a-f]{4}\n/,
          );
          expect(result.verify.stdout).toMatch(
            /target: [0-9a-f]{8}…[0-9a-f]{4}\n/,
          );
          expect(result.verify.stdout).toContain('matched: 3 of 4');
          expect(result.verify.stdout).toContain(
            "--only 'briefs/rule.forbid.rip-current.md' --mode apply",
          );
          expect(result.verify.stderr).toContain('drifted from the source');
          expect(
            asStdoutShaMasked({
              stdout: result.verify.stdout,
              sha: result.sha,
              homeDir: result.homeDir,
            }),
          ).toMatchSnapshot();
        },
      );
      then('diff exits 0 with a unified diff, source then target', () => {
        expect(result.diff.exitCode).toBe(0);
        expect(result.diff.stdout).toContain('drifted: 1 of 4');
        expect(result.diff.stdout).toContain('-never paddle into a rip');
        expect(result.diff.stdout).toContain('+never paddle into a big rip');
        expect(
          asStdoutShaMasked({
            stdout: result.diff.stdout,
            sha: result.sha,
            homeDir: result.homeDir,
          }),
        ).toMatchSnapshot();
      });
    });

    when(
      '[t1] the drift hint is followed: --only the drifted file, then verify',
      () => {
        const result = useThen('it runs', async () => {
          const peer = genPeerHome();
          const targetDir = genTempDir({
            slug: 'lift-files-target',
            git: true,
          });
          runLift({
            ...peer,
            targetDir,
            args: [...argsBase(peer), '--mode', 'apply'],
          });
          const drifted = 'roles/mechanic/briefs/rule.forbid.rip-current.md';
          const deviated = 'roles/mechanic/briefs/rule.require.wave-check.md';
          fs.writeFileSync(path.join(targetDir, drifted), 'a drift\n');
          fs.writeFileSync(path.join(targetDir, deviated), 'a deviation\n');
          const only = runLift({
            ...peer,
            targetDir,
            args: [
              ...argsBase(peer),
              '--only',
              'briefs/rule.forbid.rip-current.md',
              '--mode',
              'apply',
            ],
          });
          const verify = runLift({
            ...peer,
            targetDir,
            args: [
              ...argsBase(peer),
              '--wout',
              'briefs/rule.require.wave-check.md',
              '--mode',
              'verify',
            ],
          });
          return {
            ...peer,
            only,
            verify,
            driftedAfter: fs.readFileSync(
              path.join(targetDir, drifted),
              'utf-8',
            ),
            deviatedAfter: fs.readFileSync(
              path.join(targetDir, deviated),
              'utf-8',
            ),
          };
        });

        then('exit 0; the one file is re-copied, the other left as is', () => {
          expect(result.only.exitCode).toBe(0);
          expect(result.driftedAfter).not.toBe('a drift\n');
          expect(result.deviatedAfter).toBe('a deviation\n');
          expect(
            asStdoutShaMasked({
              stdout: result.only.stdout,
              sha: result.sha,
              homeDir: result.homeDir,
            }),
          ).toMatchSnapshot();
        });
        then('verify, with the deviation left out by --wout, exits 0', () => {
          expect(result.verify.exitCode).toBe(0);
        });
      },
    );

    when('[t2] a lifted file is deleted, then verified', () => {
      const result = useThen('it runs', async () => {
        const peer = genPeerHome();
        const targetDir = genTempDir({ slug: 'lift-files-target', git: true });
        runLift({
          ...peer,
          targetDir,
          args: [...argsBase(peer), '--mode', 'apply'],
        });
        fs.rmSync(
          path.join(
            targetDir,
            'roles/mechanic/briefs/rule.forbid.rip-current.md',
          ),
        );
        return {
          ...peer,
          ...runLift({
            ...peer,
            targetDir,
            args: [...argsBase(peer), '--mode', 'verify'],
          }),
        };
      });

      then(
        'exit 2; the drift block names the file and reads its target as absent',
        () => {
          expect(result.exitCode).toBe(2);
          expect(result.stdout).toContain(
            '├─ briefs/rule.forbid.rip-current.md',
          );
          expect(result.stdout).toContain('target: absent');
          expect(asStdoutShaMasked(result)).toMatchSnapshot();
        },
      );
    });
  });

  given('[case3] the refusals', () => {
    const refusals: {
      slug: string;
      args: (input: { sha: string }) => string[];
      expected: string;
    }[] = [
      {
        slug: 'no local clone',
        args: (input) => [
          ...argsBase(input).map((arg) =>
            arg === 'fake-org/reef-mods' ? 'fake-org/absent-mods' : arg,
          ),
        ],
        expected: 'no local clone of fake-org/absent-mods',
      },
      {
        slug: 'a ref absent in the clone',
        args: (input) => [
          ...argsBase(input).map((arg) => (arg === input.sha ? 'v9.9.9' : arg)),
        ],
        expected: 'ref not found in the clone',
      },
      {
        slug: 'a spec absent at the ref',
        args: (input) => argsBase({ ...input, spec: 'absent/boot.yml' }),
        expected: 'spec not found at the ref',
      },
      {
        slug: 'a spec that names no briefs/ or skills/ entry',
        args: (input) =>
          argsBase({
            ...input,
            spec: '.agent/repo=.mods/role=mechanic/briefs/rule.forbid.rip-current.md',
          }),
        expected: 'the spec names no briefs/ or skills/ entries',
      },
      {
        slug: 'an entry absent at the ref',
        args: (input) => argsBase({ ...input, spec: specBroken }),
        expected: '1 spec entry absent at the ref; no file written',
      },
      {
        slug: 'a --wout that names no entry',
        args: (input) => [...argsBase(input), '--wout', 'skills/typo.sh'],
        expected: '--wout names no entry of the spec',
      },
      {
        slug: 'an --only that names no entry',
        args: (input) => [...argsBase(input), '--only', 'skills/typo.sh'],
        expected: '--only names no entry of the spec',
      },
      {
        slug: 'an unknown mode',
        args: (input) => [...argsBase(input), '--mode', 'yolo'],
        expected: '--mode must be plan, apply, verify, or diff',
      },
      {
        slug: 'an absent --spec',
        args: (input) =>
          argsBase(input).filter(
            (arg, index, all) =>
              arg !== '--spec' && all[index - 1] !== '--spec',
          ),
        expected: '--spec is required',
      },
      {
        slug: 'an unknown arg',
        args: (input) => [...argsBase(input), '--wave'],
        expected: 'unknown arg --wave',
      },
      {
        slug: 'an absent --from',
        args: (input) =>
          asArgsWithout({ args: argsBase(input), flag: '--from' }),
        expected: '--from is required',
      },
      {
        slug: 'an absent --ref',
        args: (input) =>
          asArgsWithout({ args: argsBase(input), flag: '--ref' }),
        expected: '--ref is required',
      },
      {
        slug: 'an absent --into',
        args: (input) =>
          asArgsWithout({ args: argsBase(input), flag: '--into' }),
        expected: '--into is required',
      },
      {
        slug: 'an --into outside this repo',
        args: (input) =>
          asArgsWith({ args: argsBase(input), flag: '--into', value: '/' }),
        expected: '--into lies outside this repo',
      },
    ];

    refusals.forEach((refusal, index) =>
      when(`[t${index}] ${refusal.slug}`, () => {
        const result = useThen('it runs', async () => {
          const peer = genPeerHome();
          const targetDir = genTempDir({
            slug: 'lift-files-target',
            git: true,
          });
          return {
            ...peer,
            targetDir,
            ...runLift({ ...peer, targetDir, args: refusal.args(peer) }),
          };
        });

        then(
          'exit 2; a ConstraintError names the cause on both streams; naught is written',
          () => {
            expect(result.exitCode).toBe(2);
            expect(result.stdout).toContain('✋ ConstraintError');
            expect(result.stdout).toContain(refusal.expected);
            expect(result.stderr).toContain(refusal.expected);
            expect(fs.existsSync(path.join(result.targetDir, 'roles'))).toBe(
              false,
            );
            expect(asStdoutShaMasked(result)).toMatchSnapshot();
          },
        );
      }),
    );
  });

  given('[case4] the contract surface', () => {
    when('[t0] --help is asked for', () => {
      const result = useThen('it runs', async () =>
        runLift({
          homeDir: genTempDir({ slug: 'lift-files-home' }),
          targetDir: genTempDir({ slug: 'lift-files-target', git: true }),
          args: ['--help'],
        }),
      );

      then('exit 0; the header names each mode and the exit codes', () => {
        expect(result.exitCode).toBe(0);
        expect(result.stdout).toContain('.what = lift the files');
        expect(result.stdout).toContain('--mode diff');
        expect(result.stdout).toContain('exit 0 = done, 1 = malfunction');
        expect(result.stdout).not.toContain('set -euo pipefail');
        expect(result.stdout).toMatchSnapshot();
      });
    });
  });
});
