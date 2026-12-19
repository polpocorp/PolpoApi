import { Prisma, PrismaClient, Product } from '@prisma/client';
import { CompanyDbService } from '../../src/prisma/company-db.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { connectAppPrisma, createOwnerClient } from './test-db';

describe('products isolation between companies', () => {
  let owner: PrismaClient;
  let prisma: PrismaService;
  let companyDb: CompanyDbService;
  let companyA: string;
  let companyB: string;
  let productA: Product;
  let productB: Product;

  const createProduct = (
    contextCompanyId: string,
    sku: string,
    companyId = contextCompanyId,
  ) =>
    companyDb.run(contextCompanyId, (tx) =>
      tx.product.create({ data: { companyId, sku, name: sku, unit: 'UNIT' } }),
    );
  const readAll = (companyId: string) =>
    companyDb.run(companyId, (tx) => tx.product.findMany());

  beforeAll(async () => {
    owner = createOwnerClient();
    prisma = await connectAppPrisma();
    companyDb = new CompanyDbService(prisma);
  });

  beforeEach(async () => {
    companyA = (await prisma.company.create({ data: { name: 'A' } })).id;
    companyB = (await prisma.company.create({ data: { name: 'B' } })).id;
    productA = await createProduct(companyA, 'SKU-A');
    productB = await createProduct(companyB, 'SKU-B');
  });

  afterEach(async () => {
    for (const id of [companyA, companyB]) {
      await companyDb.run(id, (tx) => tx.product.deleteMany());
      await prisma.company.delete({ where: { id } });
    }
  });

  afterAll(async () => {
    await prisma?.$disconnect();
    await owner?.$disconnect();
  });

  it('reads only its own products, even by the id of another company', async () => {
    const found = await companyDb.run(companyA, (tx) =>
      tx.product.findUnique({ where: { id: productB.id } }),
    );

    expect(found).toBeNull();
    expect(await readAll(companyA)).toEqual([productA]);
    expect(await readAll(companyB)).toEqual([productB]);
  });

  it('cannot update or delete products of another company', async () => {
    const where = { id: productB.id };

    const updated = await companyDb.run(companyA, (tx) =>
      tx.product.updateMany({ where, data: { name: 'hacked' } }),
    );
    const deleted = await companyDb.run(companyA, (tx) =>
      tx.product.deleteMany({ where }),
    );

    expect([updated.count, deleted.count]).toEqual([0, 0]);
    expect(await readAll(companyB)).toEqual([productB]);
  });

  it('cannot insert into another company or move a product to it', async () => {
    await expect(createProduct(companyA, 'NEW', companyB)).rejects.toThrow(
      /row-level security/,
    );
    await expect(
      companyDb.run(companyA, (tx) =>
        tx.product.update({
          where: { id: productA.id },
          data: { companyId: companyB },
        }),
      ),
    ).rejects.toThrow(/row-level security/);

    expect(await readAll(companyA)).toEqual([productA]);
    expect(await readAll(companyB)).toEqual([productB]);
  });

  it('without a company in the context, reads 0 rows and cannot insert', async () => {
    const data: Prisma.ProductUncheckedCreateInput = {
      companyId: companyA,
      sku: 'NEW',
      name: 'NEW',
      unit: 'KG',
    };

    expect(await prisma.product.findMany()).toEqual([]);
    await expect(prisma.product.create({ data })).rejects.toThrow(
      /row-level security/,
    );
  });

  it('allows the same SKU in two companies, but not twice in one', async () => {
    const shared = await createProduct(companyB, productA.sku);

    expect(shared.sku).toBe(productA.sku);
    await expect(createProduct(companyA, productA.sku)).rejects.toMatchObject({
      code: 'P2002',
    });
  });

  it('has RLS enabled and forced, so an owner without BYPASSRLS sees 0 rows', async () => {
    const flags = await owner.$queryRaw`
      SELECT relrowsecurity, relforcerowsecurity
      FROM pg_class WHERE oid = 'products'::regclass`;

    expect(flags).toEqual([
      { relrowsecurity: true, relforcerowsecurity: true },
    ]);
    expect(await owner.product.count()).toBe(0);
  });
});
