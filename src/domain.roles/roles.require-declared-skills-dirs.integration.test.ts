import * as fs from 'fs';
import * as path from 'path';
import type { Role } from 'rhachet';
import { given, then, when } from 'test-fns';

import { ROLE_ARCHITECT } from './architect/getArchitectRole';
import { ROLE_ECOLOGIST } from './ecologist/getEcologistRole';
import { ROLE_ERGONOMIST } from './ergonomist/getErgonomistRole';
import { ROLE_MECHANIC } from './mechanic/getMechanicRole';

/**
 * .what = each role that ships a skills/ dir declares it in its role definition
 * .why  = rhachet links only the skills dirs a role declares; a skills/ dir the
 *         definition omits builds and passes its own spawn tests, yet `rhx`
 *         answers "no skill found" to every consumer
 */
const ROLES: { name: string; role: Role; shipsSkills: boolean }[] = [
  { name: 'architect', role: ROLE_ARCHITECT, shipsSkills: true },
  { name: 'ecologist', role: ROLE_ECOLOGIST, shipsSkills: false },
  { name: 'mechanic', role: ROLE_MECHANIC, shipsSkills: true },
];

/**
 * .what = the uri of each skills dir a role declares
 * .why  = `skills.dirs` may be one dir or a list; flat and path-joined, each
 *         compares equal to a dir built from __dirname
 */
const getAllDeclaredSkillDirs = (input: { role: Role }): string[] =>
  [input.role.skills?.dirs ?? []].flat().map((dir) => path.join(dir.uri));

describe('roles declare the skills dirs they ship', () => {
  given('[case1] each role this package ships', () => {
    ROLES.forEach((entry, index) => {
      const skillsDir = path.join(__dirname, entry.name, 'skills');
      when(`[t${index}] the ${entry.name} role is read`, () => {
        then('the skills/ dir on disk matches what the list expects', () => {
          expect(fs.existsSync(skillsDir)).toBe(entry.shipsSkills);
        });
        then('the role declares exactly the skills dir it ships', () => {
          const declared = getAllDeclaredSkillDirs({ role: entry.role });
          expect(declared).toEqual(entry.shipsSkills ? [skillsDir] : []);
        });
      });
    });
  });

  given('[case2] a role known to ship skills', () => {
    when('[t0] the architect role is read', () => {
      then(
        'its skills dir is on disk and declared (positive control: an absent dir proves naught)',
        () => {
          const skillsDir = path.join(__dirname, 'architect', 'skills');
          expect(fs.existsSync(skillsDir)).toBe(true);
          expect(getAllDeclaredSkillDirs({ role: ROLE_ARCHITECT })).toContain(
            skillsDir,
          );
        },
      );
    });
  });

  given('[case3] the ergonomist role, a known gap', () => {
    when('[t0] the ergonomist role is read', () => {
      then(
        'its review skills ship undeclared (.dream/v2026_11_28.fix.ergonomist-review-skills-undeclared.md); once declared, move it into case1',
        () => {
          const skillsDir = path.join(__dirname, 'ergonomist', 'skills');
          expect(fs.existsSync(skillsDir)).toBe(true);
          expect(
            getAllDeclaredSkillDirs({ role: ROLE_ERGONOMIST }),
          ).not.toContain(skillsDir);
        },
      );
    });
  });
});
