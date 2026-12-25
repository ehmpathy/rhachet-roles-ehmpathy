import { spawnSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import { genTempDir, given, then, useThen, when } from 'test-fns';

/**
 * .what = integration tests for init.claude.permissions.sh
 * .why = verify JSONC comment strip preserves :// in strings
 *        while correctly removes // comments
 */
describe('init.claude.permissions.sh', () => {
  const initPath = path.join(__dirname, 'init.claude.permissions.sh');

  /**
   * .what = sanitize dynamic values from output for stable snapshots
   */
  const sanitizeOutput = (output: string): string =>
    output.replace(
      /settings\.\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}Z\.bak\.json/g,
      'settings.TIMESTAMP.bak.json',
    );

  /**
   * .what = helper to run init in a temp git repo
   */
  const runInit = (input: {
    permissionsJsonc: string;
    settingsJson?: string;
  }): { stdout: string; stderr: string; exitCode: number } => {
    // create temp dir with git repo
    const tempDir = genTempDir({ slug: 'init-permissions-test', git: true });
    const initsDir = path.join(tempDir, 'inits');
    const claudeDir = path.join(tempDir, '.claude');

    fs.mkdirSync(initsDir, { recursive: true });
    fs.mkdirSync(claudeDir, { recursive: true });

    // write permissions file
    const permissionsFile = path.join(
      initsDir,
      'init.claude.permissions.jsonc',
    );
    fs.writeFileSync(permissionsFile, input.permissionsJsonc);

    // write settings file if provided
    const settingsFile = path.join(claudeDir, 'settings.json');
    if (input.settingsJson) {
      fs.writeFileSync(settingsFile, input.settingsJson);
    }

    // copy the init to temp dir (so it can find the .jsonc file relative to itself)
    const tempInit = path.join(initsDir, 'init.claude.permissions.sh');
    fs.copyFileSync(initPath, tempInit);
    fs.chmodSync(tempInit, '755');

    // run the init, with the runner's config dir scrubbed so only the fixture counts
    const { CLAUDE_CONFIG_DIR: _runnerConfigDir, ...envHermetic } = process.env;
    const result = spawnSync('bash', [tempInit], {
      encoding: 'utf-8',
      cwd: tempDir,
      stdio: ['pipe', 'pipe', 'pipe'],
      env: envHermetic,
    });

    // read the result settings file
    let settingsResult = '';
    if (fs.existsSync(settingsFile)) {
      settingsResult = fs.readFileSync(settingsFile, 'utf-8');
    }

    return {
      stdout:
        (result.stdout ?? '') + '\n---settings.json---\n' + settingsResult,
      stderr: result.stderr ?? '',
      exitCode: result.status ?? 1,
    };
  };

  given('[case1] jsonc with :// in strings', () => {
    when('[t0] permissions file has name:// and path:// scope patterns', () => {
      then('it should preserve :// in strings and produce valid json', () => {
        const result = runInit({
          permissionsJsonc: `{
  // this is a comment
  "permissions": {
    "allow": [
      // standalone comment
      "Bash(rhx git.repo.test --what unit --scope 'name://getUserById')",
      "Bash(rhx git.repo.test --scope 'path://src/domain')", // end comment
      "Bash(echo hello)"
    ],
    "deny": [],
    "ask": []
  }
}`,
        });

        expect(result.exitCode).toBe(0);
        expect(result.stderr).not.toContain('parse error');
        expect(result.stdout).toContain('name://getUserById');
        expect(result.stdout).toContain('path://src/domain');
        expect(sanitizeOutput(result.stdout)).toMatchSnapshot();
      });
    });
  });

  given('[case2] jsonc with only // comments (no :// strings)', () => {
    when('[t0] permissions file has standard comments', () => {
      then('it should strip comments and produce valid json', () => {
        const result = runInit({
          permissionsJsonc: `{
  // header comment
  "permissions": {
    // allow section
    "allow": [
      "Bash(echo hello)", // safe command
      "Bash(pwd)"
    ],
    "deny": [], // empty deny
    "ask": []
  }
}`,
        });

        expect(result.exitCode).toBe(0);
        expect(result.stderr).not.toContain('parse error');
        expect(result.stdout).toContain('echo hello');
        expect(result.stdout).toContain('pwd');
        expect(sanitizeOutput(result.stdout)).toMatchSnapshot();
      });
    });
  });

  given('[case3] jsonc with https:// url in string', () => {
    when('[t0] permissions file has url with ://', () => {
      then('it should preserve the url', () => {
        const result = runInit({
          permissionsJsonc: `{
  "permissions": {
    "allow": [
      "Bash(curl https://api.example.com/v1)"
    ],
    "deny": [],
    "ask": []
  }
}`,
        });

        expect(result.exitCode).toBe(0);
        expect(result.stderr).not.toContain('parse error');
        expect(result.stdout).toContain('https://api.example.com/v1');
        expect(sanitizeOutput(result.stdout)).toMatchSnapshot();
      });
    });
  });

  given('[case4] empty settings file', () => {
    when('[t0] no prior settings.json exists', () => {
      then('it should create settings.json with permissions', () => {
        const result = runInit({
          permissionsJsonc: `{
  "permissions": {
    "allow": ["Bash(pwd)"],
    "deny": [],
    "ask": []
  }
}`,
        });

        expect(result.exitCode).toBe(0);
        expect(result.stdout).toContain('permissions');
        expect(result.stdout).toContain('pwd');
        expect(sanitizeOutput(result.stdout)).toMatchSnapshot();
      });
    });
  });

  given('[case5] prior settings exist', () => {
    when('[t0] settings.json has prior content', () => {
      then('it should merge permissions without loss of prior settings', () => {
        const result = runInit({
          permissionsJsonc: `{
  "permissions": {
    "allow": ["Bash(pwd)"],
    "deny": ["Bash(rm -rf)"],
    "ask": []
  }
}`,
          settingsJson: JSON.stringify(
            {
              hooks: { onBoot: [] },
              permissions: {
                allow: ['Bash(old-allow)'],
                deny: ['Bash(old-deny)'],
              },
            },
            null,
            2,
          ),
        });

        expect(result.exitCode).toBe(0);
        // hooks should be preserved
        expect(result.stdout).toContain('hooks');
        // allow should be replaced entirely
        expect(result.stdout).toContain('pwd');
        expect(result.stdout).not.toContain('old-allow');
        // deny should be merged (both old and new)
        expect(result.stdout).toContain('rm -rf');
        expect(result.stdout).toContain('old-deny');
        expect(sanitizeOutput(result.stdout)).toMatchSnapshot();
      });
    });
  });

  given('[case5b] a prior settings.json from an older release', () => {
    // .note = an older release shipped Write(<path>) rules, which claude code
    //         never matches and flags at every boot. allow is replaced whole,
    //         but deny + ask only append — so reinit must drop them itself
    when('[t0] its deny + ask carry stale Write(<path>) rules', () => {
      const result = useThen('init runs over the older settings', () =>
        runInit({
          permissionsJsonc: `{
  "permissions": {
    "allow": ["Bash(pwd)"],
    "deny": ["Edit(.meter/*)"],
    "ask": []
  }
}`,
          settingsJson: JSON.stringify(
            {
              permissions: {
                allow: ['Write(.route/**)'],
                deny: [
                  'Write(.meter/*)',
                  'Write(.branch/.bind/*)',
                  'Bash(old-deny)',
                  'Write',
                ],
                ask: ['Write(**/.test/**)', 'Bash(old-ask)'],
              },
            },
            null,
            2,
          ),
        }),
      );

      then('it exits 0', () => {
        expect(result.exitCode).toBe(0);
      });

      then('no Write(<path>) rule survives in any list', () => {
        expect(result.stdout).not.toContain('Write(');
      });

      then('the other prior deny + ask rules survive', () => {
        expect(result.stdout).toContain('Bash(old-deny)');
        expect(result.stdout).toContain('Bash(old-ask)');
      });

      then('a bare Write tool rule survives', () => {
        expect(result.stdout).toContain('"Write"');
      });

      then('the manifest Edit deny lands', () => {
        expect(result.stdout).toContain('Edit(.meter/*)');
        expect(sanitizeOutput(result.stdout)).toMatchSnapshot();
      });
    });

    when(
      '[t1] its deny carries a Bash rule with a mid-pattern `*` and a `:*` suffix',
      () => {
        // .note = claude code reads `--org * allow:*` as a literal prefix, so it never
        //         matched; the manifest ships the glob form `--org * allow*` instead
        const result = useThen('init runs over the older settings', () =>
          runInit({
            permissionsJsonc: `{
  "permissions": {
    "allow": ["Bash(pwd)"],
    "deny": ["Bash(rhx git.commit.uses --org * allow*)"],
    "ask": []
  }
}`,
            settingsJson: JSON.stringify(
              {
                permissions: {
                  allow: [],
                  deny: [
                    'Bash(rhx git.commit.uses --org * allow:*)',
                    'Bash(rhx git.commit.uses set:*)',
                    'Bash(rhx surfboard.wax --spot * apply:*)',
                  ],
                  ask: [],
                },
              },
              null,
              2,
            ),
          }),
        );

        then(
          'the retired rule leaves; a plain `:*` rule and the glob form stay',
          () => {
            expect(result.exitCode).toBe(0);
            expect(result.stdout).not.toContain('--org * allow:*');
            expect(result.stdout).toContain('Bash(rhx git.commit.uses set:*)');
            expect(result.stdout).toContain(
              'Bash(rhx git.commit.uses --org * allow*)',
            );
          },
        );

        then(
          "a human's own `* … :*` rule stays, since the auto-approve decider still honors it",
          () => {
            expect(result.stdout).toContain(
              'Bash(rhx surfboard.wax --spot * apply:*)',
            );
          },
        );

        then('the output matches snapshot', () => {
          expect(sanitizeOutput(result.stdout)).toMatchSnapshot();
        });
      },
    );

    when(
      '[t2] its deny carries the old `:*` twin of every glob deny the REAL manifest ships',
      () => {
        // .note = the twins derive from the shipped manifest, so a glob deny added there with no
        //         twin in the init's retired list (or a typo in the list) goes red here
        const manifest = fs.readFileSync(
          path.join(__dirname, 'init.claude.permissions.jsonc'),
          'utf-8',
        );
        const twinsRetired = (
          manifest.match(/"Bash\([^"]*--org \* (allow|del)\*\)"/g) ?? []
        ).map((quoted) => quoted.slice(1, -1).replace(/\*\)$/, ':*)'));
        const result = useThen('init runs over the older settings', () =>
          runInit({
            permissionsJsonc: `{
  "permissions": {
    "allow": ["Bash(pwd)"],
    "deny": [],
    "ask": []
  }
}`,
            settingsJson: JSON.stringify(
              { permissions: { allow: [], deny: twinsRetired, ask: [] } },
              null,
              2,
            ),
          }),
        );

        then('the manifest ships all twelve org-scoped glob denies', () => {
          expect(twinsRetired).toHaveLength(12);
        });

        then('every retired twin leaves on reinit', () => {
          expect(result.exitCode).toBe(0);
          const [, settingsAfter] = result.stdout.split('---settings.json---');
          const denyAfter: string[] = JSON.parse(settingsAfter ?? '{}')
            .permissions.deny;
          expect(
            twinsRetired.filter((rule) => denyAfter.includes(rule)),
          ).toEqual([]);
        });

        then('the output matches snapshot', () => {
          expect(sanitizeOutput(result.stdout)).toMatchSnapshot();
        });
      },
    );
  });

  given('[case6] the REAL manifest guards the sponsor mutations', () => {
    /**
     * .what = read the shipped `init.claude.permissions.jsonc` and assert the
     *         sponsor entries are present.
     *
     * .why = invariant 2 has two halves — the SKILL refuses a clone (clamped by
     *        `git.commit.sponsor` `[case4]`) and the PERMISSION ENGINE refuses
     *        the command before it ever runs. the second half rested on one
     *        manual observation in one session, so a regen of the manifest that
     *        dropped these lines would ship green and hand a clone back the
     *        ability to sponsor its own commits.
     *
     * .note = every OTHER case in this file supplies its own fixture jsonc, so
     *         they grade the ENGINE and are silent about what we ship. this one
     *         reads the shipped file, deliberately.
     */
    const manifest = fs.readFileSync(
      path.join(__dirname, 'init.claude.permissions.jsonc'),
      'utf-8',
    );

    when('[t0] the deny list is read', () => {
      then('it denies set and del, in BOTH the npx and rhx forms', () => {
        // .why = the bare `rhx` alias is a separate surface from the
        //        `npx rhachet run --skill` form, and a denial that covers
        //        one leaves the other wide open — the decorative-denial
        //        defect this repo already met once on git.commit.uses.
        for (const rule of [
          'Bash(npx rhachet run --skill git.commit.sponsor set:*)',
          'Bash(npx rhachet run --skill git.commit.sponsor del:*)',
          'Bash(rhx git.commit.sponsor set:*)',
          'Bash(rhx git.commit.sponsor del:*)',
        ])
          expect(manifest).toContain(rule);
      });

      then('it denies the `--` passthrough form too', () => {
        // `rhx git.commit.sponsor -- set` reaches the same subcommand by a
        // route a prefix match on `sponsor set` never sees
        for (const rule of [
          'Bash(rhx git.commit.sponsor -- set:*)',
          'Bash(rhx git.commit.sponsor -- del:*)',
        ])
          expect(manifest).toContain(rule);
      });

      then('🔴 git.commit.bind closes the SAME `--` route', () => {
        // 🔴 .why = it matters MORE on bind than on the sponsor. the sponsor
        //        has two guards — this manifest AND a tty check in the skill —
        //        so a gap here still meets a second refusal. `git.commit.bind`
        //        carries no actor guard at all (verified: no `-t` and no
        //        `__I_AM_HUMAN` anywhere in git.commit.bind.sh), so this
        //        manifest is its ONLY line of defense, and a route left open
        //        here is simply open.
        //
        // .note = the gap was invisible until the sponsor's `--` entries were
        //        written beside bind's — the half-applied shape this drive
        //        already met once on the ROLE_REPO consolidation.
        for (const rule of [
          'Bash(npx rhachet run --skill git.commit.bind -- set:*)',
          'Bash(npx rhachet run --skill git.commit.bind -- del:*)',
          'Bash(rhx git.commit.bind -- set:*)',
          'Bash(rhx git.commit.bind -- del:*)',
        ])
          expect(manifest).toContain(rule);
      });
    });

    when('[t1] the allow list is read', () => {
      then('it permits get — a read is not a mutation', () => {
        // invariant 3: the clone must be able to explain its own state
        expect(manifest).toContain(
          'Bash(npx rhachet run --skill git.commit.sponsor get)',
        );
      });
    });
  });

  given('[case6b] the REAL manifest guards the release-meter grants', () => {
    /**
     * .what = read the shipped `init.claude.permissions.jsonc` and assert a
     *         robot cannot grant itself a release.
     *
     * .why = a release ships, so `git.release.uses` is the costlier of the two
     *        meters. the skill refuses a write with no tty; this manifest stops
     *        the invocation first. a regen that dropped these lines would ship
     *        green and leave only the tty guard between a clone and a release.
     */
    const manifest = fs.readFileSync(
      path.join(__dirname, 'init.claude.permissions.jsonc'),
      'utf-8',
    );

    when('[t0] the deny list is read', () => {
      then('it denies set and allow, in every invocation shape', () => {
        for (const rule of [
          'Bash(npx rhachet run --skill git.release.uses set:*)',
          'Bash(npx rhachet run --skill git.release.uses -- set:*)',
          'Bash(rhx git.release.uses set:*)',
          'Bash(rhx git.release.uses -- set:*)',
          'Bash(npx rhachet run --skill git.release.uses allow:*)',
          'Bash(npx rhachet run --skill git.release.uses -- allow:*)',
          'Bash(rhx git.release.uses allow:*)',
          'Bash(rhx git.release.uses -- allow:*)',
        ])
          expect(manifest).toContain(rule);
      });

      then('it denies the flag-before-verb grants and the org del', () => {
        for (const rule of [
          'Bash(rhx git.release.uses --global allow:*)',
          'Bash(rhx git.release.uses --org * allow*)',
          'Bash(npx rhachet run --skill git.release.uses --global allow:*)',
          'Bash(npx rhachet run --skill git.release.uses --org * allow*)',
          'Bash(rhx git.release.uses --org * del*)',
          'Bash(npx rhachet run --skill git.release.uses --org * del*)',
        ])
          expect(manifest).toContain(rule);
      });
    });

    when('[t1] the allow list is read', () => {
      then('it permits get — a read is not a mutation', () => {
        expect(manifest).toContain(
          'Bash(npx rhachet run --skill git.release.uses get)',
        );
      });
    });
  });

  given(
    '[case7] the REAL manifest declares file-path rules as Edit(...) only',
    () => {
      /**
       * .what = the shipped manifest holds no `Write(...)` rule, and every path
       *         the retired `Write(...)` rules named still sits under an
       *         `Edit(...)` rule.
       *
       * .why = claude code ignores a `Write(path)` rule and prints a warn for
       *        each one at every session boot; `Edit(path)` already covers every
       *        file-edit tool, Write included. so a `Write(...)` rule is noise
       *        that protects no path.
       *
       * 🔴 .why the second assert = the DENY half guards the quota meter and the
       *        bind dir from the clone. a cleanup that dropped an `Edit` twin by
       *        mistake would open the meter, and the first assert alone would
       *        still pass.
       *
       * .note = the asserts match QUOTED rules, never bare text — the manifest's
       *         own comments name `Write(path)` in prose.
       */
      const manifest = fs.readFileSync(
        path.join(__dirname, 'init.claude.permissions.jsonc'),
        'utf-8',
      );

      when('[t0] the rules are read', () => {
        then('no rule opens with Write(', () => {
          expect(manifest).not.toMatch(/"Write\(/);
        });

        // 🔴 .why each list is sliced = the DENY twins must stay DENY. a rule
        //        moved from deny to allow is still "in the manifest", so a
        //        whole-file assert would pass while it opened the meter.
        const sectionDeny = manifest.slice(
          manifest.indexOf('"deny": ['),
          manifest.indexOf('"ask": ['),
        );
        const sectionAllow = manifest.slice(manifest.indexOf('"allow": ['));

        then(
          'each deny path the Write rules named is still an Edit deny',
          () => {
            expect(sectionDeny).toContain('"deny": [');
            for (const rule of [
              '"Edit(.meter/*)"',
              '"Edit(.branch/.bind/*)"',
              '"Edit(*/**/.route/**)"',
            ]) {
              expect(sectionDeny).toContain(rule);
              expect(sectionAllow).not.toContain(rule);
            }
          },
        );

        then(
          'each allow path the Write rules named is still an Edit allow',
          () => {
            expect(sectionAllow).toContain('"allow": [');
            for (const rule of [
              '"Edit(.agent/.notes/**)"',
              '"Edit(.route/**)"',
              '"Edit(**/.test/**)"',
            ])
              expect(sectionAllow).toContain(rule);
          },
        );
      });
    },
  );

  given('[case8] the REAL manifest keeps the cutover grants human-only', () => {
    /**
     * .what = the shipped manifest denies every git.branch.uses grant, in the
     *         npx, rhx, and `--` forms, and allows the cutover verb + `get`.
     *
     * .why = the meter is the one gate on `git.branch.cutover --mode apply`. the
     *        skill trusts this manifest to keep a mechanic from a self-grant, so
     *        a regen that dropped a deny line would ship green and hand a clone
     *        unlimited cutovers. same hazard `[case6]` clamps for the sponsor.
     *
     * .note = sliced per list: a grant moved from deny to allow is still "in
     *         the manifest", so a whole-file assert would pass while it opened
     *         the meter.
     */
    const manifest = fs.readFileSync(
      path.join(__dirname, 'init.claude.permissions.jsonc'),
      'utf-8',
    );
    const sectionDeny = manifest.slice(
      manifest.indexOf('"deny": ['),
      manifest.indexOf('"ask": ['),
    );
    const sectionAllow = manifest.slice(manifest.indexOf('"allow": ['));

    when('[t0] the deny list is read', () => {
      then('every grant form is a deny, never an allow', () => {
        for (const rule of [
          '"Bash(npx rhachet run --skill git.branch.uses set:*)"',
          '"Bash(npx rhachet run --skill git.branch.uses -- set:*)"',
          '"Bash(rhx git.branch.uses set:*)"',
          '"Bash(rhx git.branch.uses -- set:*)"',
          '"Bash(npx rhachet run --skill git.branch.uses allow:*)"',
          '"Bash(npx rhachet run --skill git.branch.uses -- allow:*)"',
          '"Bash(rhx git.branch.uses allow:*)"',
          '"Bash(rhx git.branch.uses -- allow:*)"',
          '"Bash(rhx git.branch.uses --global allow:*)"',
          '"Bash(npx rhachet run --skill git.branch.uses --global allow:*)"',
          '"Bash(rhx git.branch.uses --org * allow*)"',
          '"Bash(npx rhachet run --skill git.branch.uses --org * allow*)"',
          '"Bash(rhx git.branch.uses --org * del*)"',
          '"Bash(npx rhachet run --skill git.branch.uses --org * del*)"',
        ]) {
          expect(sectionDeny).toContain(rule);
          expect(sectionAllow).not.toContain(rule);
        }
      });
    });

    when('[t1] the allow list is read', () => {
      then('it permits the cutover verb and the quota read', () => {
        for (const rule of [
          '"Bash(rhx git.branch.cutover:*)"',
          '"Bash(npx rhachet run --skill git.branch.cutover:*)"',
          '"Bash(rhx git.branch.uses get)"',
        ])
          expect(sectionAllow).toContain(rule);
      });
    });
  });

  given(
    '[case9] the REAL manifest has no Bash rule with a `*` before a `:*` suffix',
    () => {
      /**
       * .what = no quoted `Bash(...)` rule sets a `*` mid-pattern and then ends in `:*`
       *
       * 🔴 .why = claude code reads such a rule as a literal prefix, the `*` unexpanded,
       *        and warns at each session boot that it "will likely never match". in a
       *        DENY list that is a hole: `--org * allow:*` never caught
       *        `git.commit.uses --org <x> allow`, so the self-grant fell through to the
       *        broad rhx allow with no prompt. the glob form is `--org * allow*`.
       */
      const manifest = fs.readFileSync(
        path.join(__dirname, 'init.claude.permissions.jsonc'),
        'utf-8',
      );

      when('[t0] the rules are read', () => {
        const rulesBash = manifest.match(/"Bash\([^"]*\)"/g) ?? [];

        then('no rule mixes a mid-pattern `*` with the `:*` suffix', () => {
          expect(rulesBash.length).toBeGreaterThan(0);
          const rulesNeverMatch = rulesBash.filter((rule) =>
            /\*.*:\*\)"$/.test(rule),
          );
          expect(rulesNeverMatch).toEqual([]);
        });

        then('the org-scoped self-grants stay denied in the glob form', () => {
          const sectionDeny = manifest.slice(
            manifest.indexOf('"deny": ['),
            manifest.indexOf('"ask": ['),
          );
          for (const rule of [
            '"Bash(rhx git.commit.uses --org * allow*)"',
            '"Bash(npx rhachet run --skill git.commit.uses --org * allow*)"',
            '"Bash(rhx git.commit.uses --org * del*)"',
            '"Bash(npx rhachet run --skill git.commit.uses --org * del*)"',
            '"Bash(rhx git.release.uses --org * allow*)"',
            '"Bash(npx rhachet run --skill git.release.uses --org * allow*)"',
            '"Bash(rhx git.release.uses --org * del*)"',
            '"Bash(npx rhachet run --skill git.release.uses --org * del*)"',
          ])
            expect(sectionDeny).toContain(rule);
        });
      });
    },
  );
});
