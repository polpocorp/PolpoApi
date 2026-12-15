import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AuthController } from '../auth.controller';
import { AuthService } from '../auth.service';

describe('AuthController (HTTP + validation)', () => {
  let app: INestApplication;
  const auth = {
    register: jest.fn().mockResolvedValue({ message: 'ok' }),
    login: jest.fn().mockResolvedValue({ user: {}, accessToken: 't' }),
    confirmToken: jest.fn(),
  };
  const valid = { email: 'ana@gmail.com', password: 'Secret123', name: 'Ana' };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [{ provide: AuthService, useValue: auth }],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterAll(() => app.close());
  beforeEach(() => jest.clearAllMocks());

  const register = (body: object) =>
    request(app.getHttpServer()).post('/auth/register').send(body);

  it('registers a valid user with 201', async () => {
    await register(valid).expect(201);
    expect(auth.register).toHaveBeenCalledWith(valid);
  });

  it('rejects a role sent by the client with 400', async () => {
    await register({ ...valid, role: 'ADMIN' }).expect(400);
    expect(auth.register).not.toHaveBeenCalled();
  });

  it.each([
    ['too short', 'Ab1'],
    ['without a number', 'abcdefgh'],
    ['without a letter', '12345678'],
  ])('rejects a weak password (%s) with 400', async (_case, password) => {
    await register({ ...valid, password }).expect(400);
    expect(auth.register).not.toHaveBeenCalled();
  });

  it('rejects an invalid email with 400', async () => {
    await register({ ...valid, email: 'nope' }).expect(400);
  });

  it('rejects an empty name with 400', async () => {
    await register({ ...valid, name: '' }).expect(400);
  });

  it('accepts an optional companyName up to 120 characters', async () => {
    await register({ ...valid, companyName: 'A'.repeat(120) }).expect(201);
  });

  it.each([
    ['empty', ''],
    ['only spaces', '   '],
    ['longer than 120 characters', 'A'.repeat(121)],
    ['not a string', 123],
  ])(
    'rejects a companyName that is %s with 400',
    async (_case, companyName) => {
      await register({ ...valid, companyName }).expect(400);
      expect(auth.register).not.toHaveBeenCalled();
    },
  );

  it('rejects a companyId sent by the client with 400', async () => {
    await register({ ...valid, companyId: 'other-company' }).expect(400);
    expect(auth.register).not.toHaveBeenCalled();
  });

  it('rejects a login without password with 400', async () => {
    await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'ana@gmail.com' })
      .expect(400);
    expect(auth.login).not.toHaveBeenCalled();
  });

  it('logs in with valid credentials shape with 200', async () => {
    await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'ana@gmail.com', password: 'whatever' })
      .expect(200);
  });
});
