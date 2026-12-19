import { PrismaService } from '../../src/prisma/prisma.service';
import { connectAppPrisma } from './test-db';

describe('polpo_app role', () => {
  let prisma: PrismaService;

  beforeEach(async () => {
    prisma = await connectAppPrisma();
  });

  afterEach(() => prisma?.$disconnect());

  it('is the connected role and has no elevated privileges', async () => {
    const rows = await prisma.$queryRaw`
      SELECT rolname, rolsuper, rolbypassrls, rolcreatedb, rolcreaterole
      FROM pg_roles WHERE rolname = current_user`;
    expect(rows).toEqual([
      {
        rolname: 'polpo_app',
        rolsuper: false,
        rolbypassrls: false,
        rolcreatedb: false,
        rolcreaterole: false,
      },
    ]);
  });

  it('owns no table', async () => {
    const rows =
      await prisma.$queryRaw`SELECT tablename FROM pg_tables WHERE tableowner = 'polpo_app'`;
    expect(rows).toEqual([]);
  });

  it('cannot create tables, turn RLS off or read the migration history', async () => {
    await expect(
      prisma.$executeRaw`CREATE TABLE intruder (id int)`,
    ).rejects.toThrow(/permission denied/);
    await expect(
      prisma.$executeRaw`ALTER TABLE "Company" DISABLE ROW LEVEL SECURITY`,
    ).rejects.toThrow(/must be owner/);
    await expect(
      prisma.$queryRaw`SELECT 1 FROM "_prisma_migrations"`,
    ).rejects.toThrow(/permission denied/);
  });

  it('can read and write the current tables', async () => {
    const company = await prisma.company.create({ data: { name: 'Acme' } });
    await prisma.company.update({
      where: { id: company.id },
      data: { name: 'Acme 2' },
    });
    await prisma.company.delete({ where: { id: company.id } });
    await expect(prisma.user.count()).resolves.toBe(0);
    await expect(prisma.token.count()).resolves.toBe(0);
  });
});
