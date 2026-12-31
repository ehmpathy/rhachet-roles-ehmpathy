import * as fs from 'fs';
import * as path from 'path';
import { given, then, when } from 'test-fns';

/**
 * .what = clamps on this repo's own split-layout settings: the two entries rhachet does not own
 * .why = rhachet lays out `.claude/` but writes neither the `settings.local.json` link nor the
 *        `PermissionRequest` hook entry; both are hand-held here, and one dir rebuild already
 *        dropped them once in silence. a plain session needs the link to see the repo's allows
 *        and hooks; the auto-approve seam needs the entry. these cases go red when either is lost
 * .note = the real claude binary cannot run in ci, so the link's effect is proven by the repo
 *         probe `probe.claude.settings-link`; this test guards the link's presence, at no cost
 */
describe('repo .claude settings', () => {
  const repoRoot = path.join(__dirname, '..', '..');
  const claudeDir = path.join(repoRoot, '.claude');

  given('[case1] the repo on the split layout', () => {
    when('[t0] settings.local.json is read', () => {
      then('it is a link to settings.of.repo.json, so a plain session loads the repo settings', () => {
        const localPath = path.join(claudeDir, 'settings.local.json');
        expect(fs.lstatSync(localPath).isSymbolicLink()).toBe(true);
        expect(fs.readlinkSync(localPath)).toEqual('settings.of.repo.json');
      });
    });

    when('[t1] settings.of.repo.json is read', () => {
      then('it registers the PermissionRequest hook that decides permission prompts', () => {
        // the declared shape narrows the parsed value at the boundary; every level may be
        // absent, so a malformed entry reads as "no command", never as a TypeError
        const settings: {
          hooks?: Record<string, { hooks?: { command?: string }[] }[]>;
        } = JSON.parse(
          fs.readFileSync(path.join(claudeDir, 'settings.of.repo.json'), 'utf-8'),
        );
        const commands = (settings.hooks?.PermissionRequest ?? []).flatMap(
          (entry) => (entry.hooks ?? []).map((hook) => hook.command ?? ''),
        );
        const deciders = commands.filter((command) =>
          command.includes('permissionrequest.decide-permissions.sh'),
        );
        expect(deciders).toHaveLength(1);
      });
    });

    when('[t2] the memory import chain is read', () => {
      then('CLAUDE.md links to AGENTS.md, which imports boot.md, so the role briefs boot', () => {
        // .note = boot.md itself is untracked: rhachet renders it at `rhx init`, and
        //         boot.yml.integration.test.ts guards that render. the chain to it is
        //         tracked, so a dir rebuild that drops either link would boot no briefs
        const claudeMdPath = path.join(claudeDir, 'CLAUDE.md');
        expect(fs.lstatSync(claudeMdPath).isSymbolicLink()).toBe(true);
        expect(fs.readlinkSync(claudeMdPath)).toEqual('AGENTS.md');
        const agentsMd = fs.readFileSync(path.join(claudeDir, 'AGENTS.md'), 'utf-8');
        expect(agentsMd.split('\n')).toContain('@boot.md');
      });
    });
  });
});
