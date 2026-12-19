import { Prisma, PrismaClient } from '@prisma/client';
import { CompanyDbService } from '../../src/prisma/company-db.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import {
  connectAppPrisma,
  createOwnerClient,
  protectByCompany,
} from './test-db';

const COMPANY_A = '0193a000-0000-7000-8000-00000000000a';
const COMPANY_B = '0193a000-0000-7000-8000-00000000000b';

const readNames = async (db: Prisma.TransactionClient) => {
  const rows = await db.$queryRaw<
    { name: string }[]
  >`SELECT name FROM test_items ORDER BY name`;
  return rows.map((row) => row.name);
};
const readPid = async (db: Prisma.TransactionClient) =>
  (await db.$queryRaw<{ pid: number }[]>`SELECT pg_backend_pid() AS pid`)[0]
    .pid;

let owner: PrismaClient;
let prisma: PrismaService;

beforeAll(async () => {
  owner = createOwnerClient();
  await owner.$executeRaw`CREATE TABLE test_items (name text, company_id uuid NOT NULL)`;
  await protectByCompany(owner, 'test_items');
  await owner.$executeRaw`INSERT INTO test_items VALUES ('a1', ${COMPANY_A}::uuid), ('b1', ${COMPANY_B}::uuid)`;
});

afterEach(() => prisma?.$disconnect());

afterAll(async () => {
  await owner.$executeRaw`DROP TABLE IF EXISTS test_items`;
  await owner.$disconnect();
});

describe('CompanyDbService.run', () => {
  it('sets the company only inside the transaction, on the same connection', async () => {
    prisma = await connectAppPrisma(1);
    const companyDb = new CompanyDbService(prisma);

    const inside = await companyDb.run(COMPANY_A, async (tx) => ({
      pid: await readPid(tx),
      names: await readNames(tx),
    }));

    expect(inside.names).toEqual(['a1']);
    expect(await readPid(prisma)).toBe(inside.pid);
    expect(await readNames(prisma)).toEqual([]);
  });

  it('cannot write rows of another company, and rolls back', async () => {
    prisma = await connectAppPrisma();
    const companyDb = new CompanyDbService(prisma);

    const write = companyDb.run(COMPANY_A, async (tx) => {
      await tx.$executeRaw`INSERT INTO test_items VALUES ('a2', ${COMPANY_A}::uuid)`;
      await tx.$executeRaw`INSERT INTO test_items VALUES ('b2', ${COMPANY_B}::uuid)`;
    });

    await expect(write).rejects.toThrow(/row-level security/);
    await expect(companyDb.run(COMPANY_A, readNames)).resolves.toEqual(['a1']);
  });

  it('keeps two companies apart while both transactions are open', async () => {
    prisma = await connectAppPrisma(2);
    const companyDb = new CompanyDbService(prisma);
    let open = 0;
    let release: () => void;
    const bothOpen = new Promise<void>((resolve) => (release = resolve));
    const readWhenBothOpen = async (tx: Prisma.TransactionClient) => {
      if (++open === 2) release();
      await bothOpen;
      return readNames(tx);
    };

    const results = await Promise.all([
      companyDb.run(COMPANY_A, readWhenBothOpen),
      companyDb.run(COMPANY_B, readWhenBothOpen),
    ]);

    expect(results).toEqual([['a1'], ['b1']]);
  });

  it.each(['', 'company-a', `${COMPANY_A}' OR '1'='1`])(
    'rejects %p without touching the database',
    async (id) => {
      prisma = await connectAppPrisma();
      const work = jest.fn();
      await expect(new CompanyDbService(prisma).run(id, work)).rejects.toThrow(
        'companyId must be a UUID',
      );
      expect(work).not.toHaveBeenCalled();
    },
  );
});
