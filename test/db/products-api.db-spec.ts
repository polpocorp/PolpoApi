import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { ProductsModule } from '../../src/modules/products/products.module';
import { CompanyDbService } from '../../src/prisma/company-db.service';
import { PrismaModule } from '../../src/prisma/prisma.module';
import { PrismaService } from '../../src/prisma/prisma.service';
import { connectAppPrisma, connectBypassPrisma } from './test-db';

// The second role proves that the companyId filter works without RLS.
describe.each([
  ['polpo_app', connectAppPrisma],
  ['a role that bypasses RLS', connectBypassPrisma],
])('products API connected as %s', (_role, connect) => {
  let app: INestApplication;
  let prisma: PrismaService;
  let companyA: string;
  let companyB: string;

  const send = (
    companyId: string,
    method: 'get' | 'post' | 'patch' | 'delete',
    path = '',
    body?: object,
  ) => {
    const jwt = app.get(JwtService, { strict: false });
    const token = jwt.sign({ sub: 'u1', companyId, role: 'ADMIN' });
    return request(app.getHttpServer())
      [method](`/products${path}`)
      .set('Authorization', `Bearer ${token}`)
      .send(body);
  };
  const create = async (companyId: string, sku: string) => {
    const product = { name: sku, sku, unit: 'UNIT' };
    return (await send(companyId, 'post', '', product).expect(201)).body;
  };

  beforeAll(async () => {
    process.env.JWT_SECRET = 'test-secret';
    process.env.WEB_URL = 'http://localhost';
    prisma = await connect();
    const moduleRef = await Test.createTestingModule({
      imports: [PrismaModule, ProductsModule],
    })
      .overrideProvider(PrismaService)
      .useValue(prisma)
      .compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });

  beforeEach(async () => {
    companyA = (await prisma.company.create({ data: { name: 'A' } })).id;
    companyB = (await prisma.company.create({ data: { name: 'B' } })).id;
  });

  afterEach(async () => {
    for (const id of [companyA, companyB]) {
      await new CompanyDbService(prisma).run(id, (tx) =>
        tx.product.deleteMany({ where: { companyId: id } }),
      );
      await prisma.company.delete({ where: { id } });
    }
  });

  afterAll(() => app?.close());

  it('creates, reads, edits and deletes a product of its own company', async () => {
    const product = await create(companyA, 'mate');
    const path = `/${product.id}`;

    expect(product).toMatchObject({ companyId: companyA, sku: 'MATE' });
    await send(companyA, 'patch', path, { sku: ' new ' }).expect(200);
    const { body } = await send(companyA, 'get', path).expect(200);
    expect(body).toMatchObject({ name: 'mate', sku: 'NEW' });
    await send(companyA, 'patch', path, {}).expect(400);
    await send(companyA, 'delete', path).expect(204);
    await send(companyA, 'get', path).expect(404);
  });

  it('cannot see, edit or delete products of another company', async () => {
    const productB = await create(companyB, 'B1');
    const path = `/${productB.id}`;

    const { body } = await send(companyA, 'get').expect(200);
    expect(body).toEqual({ items: [], nextCursor: null });
    await send(companyA, 'get', path).expect(404);
    await send(companyA, 'patch', path, { name: 'hacked' }).expect(404);
    await send(companyA, 'delete', path).expect(404);

    const after = await send(companyB, 'get', path).expect(200);
    expect(after.body).toEqual(productB);
  });

  it('rejects a repeated SKU with 409, but only inside the company', async () => {
    await create(companyA, 'same');
    const other = await create(companyA, 'other');
    await create(companyB, 'same');

    const repeated = { name: 'x', sku: ' Same', unit: 'KG' };
    await send(companyA, 'post', '', repeated).expect(409);
    await send(companyA, 'patch', `/${other.id}`, { sku: 'same' }).expect(409);
  });

  it('pages from newest to oldest without mixing companies', async () => {
    for (const sku of ['A1', 'A2', 'A3']) await create(companyA, sku);
    await create(companyB, 'B1');
    const skus = (items: { sku: string }[]) => items.map((item) => item.sku);

    const first = (await send(companyA, 'get', '?limit=2')).body;
    const next = `?limit=2&cursor=${first.nextCursor}`;
    const second = (await send(companyA, 'get', next)).body;

    expect(skus(first.items)).toEqual(['A3', 'A2']);
    expect(skus(second.items)).toEqual(['A1']);
    expect(second.nextCursor).toBeNull();
  });
});
