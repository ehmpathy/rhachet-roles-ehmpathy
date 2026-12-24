import { ConstraintError } from 'helpful-errors';
import { getError } from 'test-fns';

import { asClampChildArgs } from './asClampChildArgs';

describe('asClampChildArgs', () => {
  test('named args read in any order', () => {
    expect(
      asClampChildArgs({
        argv: ['--fence', 'on', '--settings', '/s.json', '--link', '/l.json'],
      }),
    ).toEqual({ link: '/l.json', settings: '/s.json', fence: 'on' });
  });

  test('an absent link is a ConstraintError', () => {
    const error = getError(() =>
      asClampChildArgs({ argv: ['--settings', '/s.json', '--fence', 'off'] }),
    );
    expect(error).toBeInstanceOf(ConstraintError);
  });

  test('a flag with no value is a ConstraintError', () => {
    const error = getError(() =>
      asClampChildArgs({ argv: ['--link', '/l.json', '--settings'] }),
    );
    expect(error).toBeInstanceOf(ConstraintError);
  });

  test('a fence that is neither on nor off is a ConstraintError', () => {
    const error = getError(() =>
      asClampChildArgs({
        argv: ['--link', '/l.json', '--settings', '/s.json', '--fence', 'maybe'],
      }),
    );
    expect(error).toBeInstanceOf(ConstraintError);
  });
});
