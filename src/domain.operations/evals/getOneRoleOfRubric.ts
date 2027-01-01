import * as fs from 'fs';
import { ConstraintError } from 'helpful-errors';
import * as path from 'path';

/**
 * .what = finds the role whose skills define a rubric
 * .why  = rhachet claims --role for itself, so the cli cannot depend on it; the rubric slug already names its role
 * .note = a slug that two roles declare is refused, since the order of the roles would pick the owner
 */
export const getOneRoleOfRubric = (input: {
  /** rubric slug */
  rubric: string;
  /** roles whose skills may declare a rubric */
  roles: string[];
  /** the directory that contains one directory per role */
  domainRolesDir: string;
}): string | null => {
  const rolesOfRubric = input.roles.filter((role) =>
    fs.existsSync(
      path.join(
        input.domainRolesDir,
        role,
        'skills',
        'review',
        `review.rubric=${input.rubric}.sh`,
      ),
    ),
  );

  // a slug in two roles has no one owner
  if (rolesOfRubric.length > 1)
    throw new ConstraintError('more than one role declares this rubric', {
      rubric: input.rubric,
      roles: rolesOfRubric,
      fix: 'rename the rubric in one role so each slug has one owner',
    });

  return rolesOfRubric[0] ?? null;
};
