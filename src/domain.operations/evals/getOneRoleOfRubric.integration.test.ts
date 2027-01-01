import * as fs from 'fs';
import { ConstraintError } from 'helpful-errors';
import * as path from 'path';
import {
  genTempDir,
  getError,
  given,
  then,
  useBeforeAll,
  when,
} from 'test-fns';

import { getOneRoleOfRubric } from './getOneRoleOfRubric';

describe('getOneRoleOfRubric', () => {
  given('[case1] a roles dir where two roles declare one rubric each', () => {
    const scene = useBeforeAll(async () => {
      const dir = genTempDir({ slug: 'getOneRoleOfRubric', git: false });
      for (const [role, rubric] of [
        ['architect', 'arch-hazards-maintenance'],
        ['mechanic', 'mech-failhides'],
      ] as const) {
        const skillsDir = path.join(dir, role, 'skills', 'review');
        fs.mkdirSync(skillsDir, { recursive: true });
        fs.writeFileSync(
          path.join(skillsDir, `review.rubric=${rubric}.sh`),
          '#!/usr/bin/env bash\n',
        );
      }
      return { dir };
    });

    when('[t0] the rubric is declared by the second role searched', () => {
      then('it returns that role', () => {
        const role = getOneRoleOfRubric({
          rubric: 'mech-failhides',
          roles: ['architect', 'mechanic', 'ergonomist'],
          domainRolesDir: scene.dir,
        });
        expect(role).toEqual('mechanic');
      });
    });

    when('[t1] the rubric is declared by the first role searched', () => {
      then('it returns that role', () => {
        const role = getOneRoleOfRubric({
          rubric: 'arch-hazards-maintenance',
          roles: ['architect', 'mechanic', 'ergonomist'],
          domainRolesDir: scene.dir,
        });
        expect(role).toEqual('architect');
      });
    });

    when('[t2] no role declares the rubric', () => {
      then('it returns null, so the caller can refuse with a fix', () => {
        const role = getOneRoleOfRubric({
          rubric: 'not-a-rubric',
          roles: ['architect', 'mechanic', 'ergonomist'],
          domainRolesDir: scene.dir,
        });
        expect(role).toBeNull();
      });
    });

    when('[t3] a role in the list has no skills dir at all', () => {
      then('it skips that role and still finds the rubric', () => {
        const role = getOneRoleOfRubric({
          rubric: 'mech-failhides',
          roles: ['ergonomist', 'mechanic'],
          domainRolesDir: scene.dir,
        });
        expect(role).toEqual('mechanic');
      });
    });
  });

  given('[case2] a roles dir where two roles declare the same rubric', () => {
    const scene = useBeforeAll(async () => {
      const dir = genTempDir({ slug: 'getOneRoleOfRubric-twin', git: false });
      for (const role of ['architect', 'mechanic']) {
        const skillsDir = path.join(dir, role, 'skills', 'review');
        fs.mkdirSync(skillsDir, { recursive: true });
        fs.writeFileSync(
          path.join(skillsDir, 'review.rubric=twin.sh'),
          '#!/usr/bin/env bash\n',
        );
      }
      return { dir };
    });

    when('[t0] the owner of the twin rubric is asked for', () => {
      then(
        'it refuses, since the role order would pick the owner',
        async () => {
          const error = await getError(() =>
            getOneRoleOfRubric({
              rubric: 'twin',
              roles: ['architect', 'mechanic'],
              domainRolesDir: scene.dir,
            }),
          );
          expect(error).toBeInstanceOf(ConstraintError);
          expect(error.message).toContain('more than one role');
        },
      );
    });
  });
});
