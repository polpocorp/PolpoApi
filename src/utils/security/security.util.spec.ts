import { randomInt } from 'node:crypto';
import { SecurityUtil } from './security.util';

jest.mock('node:crypto', () => ({
  ...jest.requireActual('node:crypto'),
  randomInt: jest.fn(jest.requireActual('node:crypto').randomInt),
}));

describe('SecurityUtil.generateRandomToken', () => {
  const util = new SecurityUtil();

  it('returns an alphanumeric code of the requested length', () => {
    expect(util.generateRandomToken()).toMatch(/^[0-9A-Za-z]{8}$/);
    expect(util.generateRandomToken(12)).toHaveLength(12);
  });

  it('draws every character from crypto.randomInt', () => {
    jest.mocked(randomInt).mockClear();

    util.generateRandomToken(8);

    expect(randomInt).toHaveBeenCalledTimes(8);
  });
});
