import { INestApplication } from '@nestjs/common';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { ProductsController } from './products.controller';
import { ProductsService } from './products.service';

const ID = '0193a000-0000-7000-8000-000000000001';
const valid = { name: 'Mate', sku: 'M1', unit: 'UNIT' };

describe('ProductsController (HTTP, guards and validation)', () => {
  let app: INestApplication;
  let jwt: JwtService;
  const service = {
    create: jest.fn(),
    list: jest.fn(),
    get: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [JwtModule.register({ secret: 'test-secret' })],
      controllers: [ProductsController],
      providers: [{ provide: ProductsService, useValue: service }],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    jwt = app.get(JwtService);
  });

  afterAll(() => app.close());
  beforeEach(() => jest.clearAllMocks());

  const send = (method: string, path: string, body?: object, role = 'ADMIN') =>
    request(app.getHttpServer())
      [method as 'get'](path)
      .set('Authorization', `Bearer ${jwt.sign({ companyId: 'c1', role })}`)
      .send(body);

  it('rejects a request without token, or with an expired one, with 401', async () => {
    const expired = `Bearer ${jwt.sign({ companyId: 'c1', exp: 1 })}`;
    const get = () => request(app.getHttpServer()).get('/products');

    await get().expect(401);
    await get().set('Authorization', expired).expect(401);
    expect(service.list).not.toHaveBeenCalled();
  });

  it.each([
    ['ADMIN', 200, 201, 200, 204],
    ['SELLER', 200, 201, 200, 403],
    ['ACCOUNTANT', 200, 403, 403, 403],
    ['USER', 200, 403, 403, 403],
  ])(
    '%s gets %i reading, %i creating, %i editing and %i deleting',
    async (role, read, create, update, remove) => {
      await send('get', '/products', undefined, role).expect(read);
      await send('get', `/products/${ID}`, undefined, role).expect(read);
      await send('post', '/products', valid, role).expect(create);
      await send('patch', `/products/${ID}`, valid, role).expect(update);
      await send('delete', `/products/${ID}`, undefined, role).expect(remove);
    },
  );

  it('normalizes name and SKU the same way on create and update', async () => {
    const raw = { name: ' Mate ', sku: ' ab-1 ' };
    const clean = { name: 'Mate', sku: 'AB-1' };

    await send('post', '/products', { ...raw, unit: 'KG' }).expect(201);
    await send('patch', `/products/${ID}`, raw).expect(200);

    expect(service.create).toHaveBeenCalledWith('c1', { ...clean, unit: 'KG' });
    expect(service.update).toHaveBeenCalledWith(
      { companyId: 'c1', id: ID },
      clean,
    );
  });

  it.each([
    ['a companyId', { companyId: 'c2' }],
    ['a null name', { name: null }],
    ['a blank SKU', { sku: '  ' }],
    ['a SKU that is too long', { sku: 'A'.repeat(65) }],
    ['an unknown unit', { unit: 'BOX' }],
  ])('rejects %s in the body with 400', async (_case, wrong) => {
    await send('post', '/products', { ...valid, ...wrong }).expect(400);
    await send('patch', `/products/${ID}`, wrong).expect(400);
    expect(service.create).not.toHaveBeenCalled();
    expect(service.update).not.toHaveBeenCalled();
  });

  it('lists 20 products by default and takes limit and cursor', async () => {
    await send('get', '/products').expect(200);
    await send('get', `/products?limit=100&cursor=${ID}`).expect(200);

    expect(service.list).toHaveBeenNthCalledWith(1, 'c1', { limit: 20 });
    expect(service.list).toHaveBeenNthCalledWith(2, 'c1', {
      limit: 100,
      cursor: ID,
    });
  });

  it.each([
    '?limit=0',
    '?limit=101',
    '?limit=1.5',
    '?limit=x',
    '?cursor=a',
    '/a',
  ])('rejects GET /products%s with 400', async (path) => {
    await send('get', `/products${path}`).expect(400);
    expect(service.list).not.toHaveBeenCalled();
  });
});
