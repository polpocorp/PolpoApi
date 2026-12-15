import { NotFoundException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { AuthService } from '../auth.service';
import { UsersService } from '../../users/users.service';

const PASSWORD = 'Secret123';

async function buildUser(overrides: Record<string, unknown> = {}) {
  return {
    id: 'u1',
    companyId: 'company-a',
    email: 'ana@gmail.com',
    name: 'Ana',
    role: 'ADMIN',
    isVerified: true,
    password: await bcrypt.hash(PASSWORD, 4),
    ...overrides,
  };
}

function buildService() {
  const users = {
    create: jest.fn().mockResolvedValue({ user: {}, token: 'ABCD1234' }),
    findByEmail: jest.fn(),
    validateToken: jest.fn(),
    saveAccessToken: jest.fn(),
  };
  const jwt = new JwtService({
    secret: 'test-secret',
    signOptions: { expiresIn: '1h' },
  });
  const service = new AuthService(users as unknown as UsersService, jwt);
  return { service, users, jwt };
}

describe('AuthService.register', () => {
  it('creates the user and asks to verify the email', async () => {
    const { service, users } = buildService();
    const dto = { email: 'ana@gmail.com', password: PASSWORD, name: 'Ana' };

    const result = await service.register(dto);

    expect(users.create).toHaveBeenCalledWith(dto);
    expect(result).toEqual({
      message: 'User registered. Please verify your email.',
    });
  });
});

describe('AuthService.login', () => {
  it('returns the user and a JWT that carries the real role', async () => {
    const { service, users, jwt } = buildService();
    users.findByEmail.mockResolvedValue(await buildUser());

    const result = await service.login({
      email: 'ana@gmail.com',
      password: PASSWORD,
    });

    expect(result.user).toEqual({
      id: 'u1',
      email: 'ana@gmail.com',
      role: 'ADMIN',
    });
    const payload = jwt.verify(result.accessToken);
    expect(payload).toMatchObject({
      sub: 'u1',
      companyId: 'company-a',
      email: 'ana@gmail.com',
      role: 'ADMIN',
    });
    expect(users.saveAccessToken).toHaveBeenCalledWith(
      expect.objectContaining({ token: result.accessToken, userId: 'u1' }),
    );
  });

  it('issues a distinct token each time, even within the same second', async () => {
    const { service, users } = buildService();
    users.findByEmail.mockResolvedValue(await buildUser());
    jest.spyOn(Date, 'now').mockReturnValue(1_800_000_000_000);
    const credentials = { email: 'ana@gmail.com', password: PASSWORD };

    const first = await service.login(credentials);
    const second = await service.login(credentials);

    jest.restoreAllMocks();
    expect(first.accessToken).not.toBe(second.accessToken);
  });

  it('signs each user with the company stored in the database', async () => {
    const { service, users, jwt } = buildService();
    users.findByEmail
      .mockResolvedValueOnce(await buildUser())
      .mockResolvedValueOnce(
        await buildUser({
          id: 'u2',
          companyId: 'company-b',
          email: 'bo@gmail.com',
        }),
      );

    const a = await service.login({
      email: 'ana@gmail.com',
      password: PASSWORD,
    });
    const b = await service.login({
      email: 'bo@gmail.com',
      password: PASSWORD,
    });

    expect(jwt.verify(a.accessToken)).toMatchObject({ companyId: 'company-a' });
    expect(jwt.verify(b.accessToken)).toMatchObject({ companyId: 'company-b' });
  });

  it('answers an unknown email with the same 401 as a wrong password', async () => {
    const { service, users } = buildService();
    users.findByEmail.mockResolvedValue(null);

    await expect(
      service.login({ email: 'ghost@gmail.com', password: PASSWORD }),
    ).rejects.toThrow(new UnauthorizedException('Invalid email or password'));
  });

  it('rejects a wrong password with 401', async () => {
    const { service, users } = buildService();
    users.findByEmail.mockResolvedValue(await buildUser());

    await expect(
      service.login({ email: 'ana@gmail.com', password: 'Wrong1234' }),
    ).rejects.toThrow(new UnauthorizedException('Invalid email or password'));
  });

  it('does not reveal that an unverified account exists when the password is wrong', async () => {
    const { service, users } = buildService();
    users.findByEmail.mockResolvedValue(await buildUser({ isVerified: false }));

    await expect(
      service.login({ email: 'ana@gmail.com', password: 'Wrong1234' }),
    ).rejects.toThrow(new UnauthorizedException('Invalid email or password'));
  });

  it('rejects an unverified account with the right password', async () => {
    const { service, users } = buildService();
    users.findByEmail.mockResolvedValue(await buildUser({ isVerified: false }));

    await expect(
      service.login({ email: 'ana@gmail.com', password: PASSWORD }),
    ).rejects.toThrow(new UnauthorizedException('Email not verified'));
    expect(users.saveAccessToken).not.toHaveBeenCalled();
  });
});

describe('AuthService.confirmToken', () => {
  it('returns the user without the password hash, plus an accessToken', async () => {
    const { service, users, jwt } = buildService();
    users.validateToken.mockResolvedValue(await buildUser());

    const result = await service.confirmToken('ABCD1234');

    expect(result.user).not.toHaveProperty('password');
    expect(result.user).toMatchObject({ id: 'u1', role: 'ADMIN' });
    expect(jwt.verify(result.accessToken)).toMatchObject({
      sub: 'u1',
      companyId: 'company-a',
    });
  });

  it('propagates an invalid or expired token as 404 without signing anything', async () => {
    const { service, users } = buildService();
    users.validateToken.mockRejectedValue(
      new NotFoundException('Invalid or expired token'),
    );

    await expect(service.confirmToken('ZZZZZZZZ')).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(users.saveAccessToken).not.toHaveBeenCalled();
  });
});
