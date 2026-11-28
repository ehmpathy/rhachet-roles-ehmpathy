import { Role } from 'rhachet';

/**
 * .what = the architect role definition
 * .why = defines briefs and skills for the architect; it declares no hooks,
 *        since rhachet repo introspect refuses a role that boots its own role
 */
export const ROLE_ARCHITECT: Role = Role.build({
  slug: 'architect',
  name: 'Architect',
  purpose: 'design system',
  readme: { uri: `${__dirname}/readme.md` },
  boot: { uri: `${__dirname}/boot.yml` },
  traits: [],
  skills: {
    dirs: [{ uri: `${__dirname}/skills` }],
    refs: [],
  },
  briefs: {
    dirs: [{ uri: __dirname + '/briefs' }],
  },
  // .note = no self-boot hook. briefs reach a session via the brain dir boot.md render,
  //         and rhachet's `repo introspect` refuses a role that boots itself from a hook
});
