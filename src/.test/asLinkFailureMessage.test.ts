import { given, then, when } from 'test-fns';

import { asLinkFailureMessage } from './asLinkFailureMessage';

describe('asLinkFailureMessage', () => {
  given('[case1] the link failure a pnpm consumer saw on 1.46.0', () => {
    when('[t0] the message renders', () => {
      const message = asLinkFailureMessage({
        result: {
          exitCode: 1,
          stdout: '🔭 search for linked roles with hooks...\n',
          stderr: [
            '💥 MalfunctionError: 1 hook discovery error:',
            "   └─ ehmpathy/mechanic [load]: Error: Cannot find module 'rhachet-brains-openrouter'",
            'Require stack:',
            '- /tmp/consumer/node_modules/.pnpm/rhachet-roles-ehmpathy@1.46.0_x/node_modules/rhachet-roles-ehmpathy/dist/domain.operations/guardBorder/getAllGuardBorderBrainAtoms.js',
            '- /tmp/consumer/node_modules/.pnpm/rhachet-roles-ehmpathy@1.46.0_x/node_modules/rhachet-roles-ehmpathy/dist/index.js',
          ].join('\n'),
        },
      });

      then('it names the absent module and the file that requires it', () => {
        expect(message).toContain(
          "├─ Cannot find module 'rhachet-brains-openrouter'",
        );
        expect(message).toContain(
          '├─ required by: dist/domain.operations/guardBorder/getAllGuardBorderBrainAtoms.js',
        );
      });

      then('it points at the clamp for the fix', () => {
        expect(message).toContain(
          'rhx git.repo.test --what integration --scope package.runtime-imports --mode apply',
        );
      });

      then('the message matches snapshot', () => {
        expect(message).toMatchSnapshot();
      });
    });
  });

  given('[case2] a link failure with no module error in its output', () => {
    when('[t0] the message renders', () => {
      const message = asLinkFailureMessage({
        result: { exitCode: 2, stdout: '', stderr: 'a different fault' },
      });

      then('it says the output shows no absent module, and points below', () => {
        expect(message).toContain(
          'no "Cannot find module" in its output; read the output below',
        );
        expect(message).not.toContain('required by');
        expect(message).not.toContain('must be in dependencies');
        expect(message).toContain('got 2');
        expect(message).toMatchSnapshot();
      });

      then('it still carries the raw output after the tree', () => {
        expect(message.endsWith('a different fault')).toEqual(true);
      });
    });
  });
});
