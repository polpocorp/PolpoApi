import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PrismaClient, Role } from '@prisma/client';
import { createOwnerClient } from './test-db';

const MIGRATION = readFileSync(
  join(
    __dirname,
    '../../prisma/migrations/20261219151315_founder_admin/migration.sql',
  ),
  'utf8',
);
const ROLLBACK = new Error('rollback');

// [name, role, day of creation]. The newest user of "shared" is inserted first.
const COMPANIES: Record<string, [string, Role, number][]> = {
  one: [['one-founder', 'USER', 1]],
  two: [['two-founder', 'USER', 2]],
  shared: [
    ['shared-second', 'USER', 4],
    ['shared-founder', 'USER', 3],
  ],
  manual: [
    ['manual-founder', 'SELLER', 5],
    ['manual-second', 'USER', 6],
  ],
};

describe('founder_admin migration', () => {
  let owner: PrismaClient;

  beforeAll(() => {
    owner = createOwnerClient();
  });

  afterAll(() => owner.$disconnect());

  it('makes ADMIN only the oldest USER of each company, and can run twice', async () => {
    const changed: number[] = [];
    let roles: Record<string, Role> = {};

    // Rolled back, so the other specs never see these rows.
    const run = owner.$transaction(async (tx) => {
      for (const [company, users] of Object.entries(COMPANIES)) {
        const { id: companyId } = await tx.company.create({
          data: { name: company },
        });
        for (const [name, role, day] of users) {
          const createdAt = new Date(Date.UTC(2026, 0, day));
          const email = `${name}@example.com`;
          await tx.user.create({
            data: { companyId, name, email, password: 'x', role, createdAt },
          });
        }
      }
      changed.push(await tx.$executeRawUnsafe(MIGRATION));
      changed.push(await tx.$executeRawUnsafe(MIGRATION));
      const users = await tx.user.findMany();
      roles = Object.fromEntries(users.map((user) => [user.name, user.role]));
      throw ROLLBACK;
    });

    await expect(run).rejects.toBe(ROLLBACK);
    expect(changed).toEqual([3, 0]);
    expect(roles).toEqual({
      'one-founder': 'ADMIN',
      'two-founder': 'ADMIN',
      'shared-founder': 'ADMIN',
      'shared-second': 'USER',
      'manual-founder': 'SELLER',
      'manual-second': 'USER',
    });
  });
});
