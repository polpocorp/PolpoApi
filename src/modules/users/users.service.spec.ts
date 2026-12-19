import {
  BadRequestException,
  ConflictException,
  InternalServerErrorException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { UsersService } from './users.service';
import { PrismaService } from '../../prisma/prisma.service';
import { EmailService } from '../email/email.service';
import { SecurityUtil } from '../../utils/security/security.util';
import { RegisterDto } from '../auth/dto/register.dto';

const dto: RegisterDto = {
  email: 'ana@gmail.com',
  password: 'Secret123',
  name: 'Ana',
};

const WEB_URL = 'https://app.polpo.test';

function buildService(
  nodeEnv: string,
  env: Record<string, string> = { WEB_URL },
) {
  const tx = {
    company: {
      create: jest.fn().mockResolvedValue({ id: 'c1' }),
      delete: jest.fn(),
    },
    user: {
      create: jest
        .fn()
        .mockResolvedValue({ id: 'u1', companyId: 'c1', ...dto }),
      delete: jest.fn(),
    },
    token: {
      create: jest.fn().mockResolvedValue({ token: 'ABCD1234' }),
      deleteMany: jest.fn(),
    },
  };
  const prisma = {
    user: { findUnique: jest.fn().mockResolvedValue(null) },
    token: { create: jest.fn() },
    $transaction: jest.fn(async (fn: (t: typeof tx) => Promise<unknown>) =>
      fn(tx),
    ),
  };
  const mail = { send: jest.fn().mockResolvedValue(undefined) };
  const security = {
    validateEmailDomain: jest.fn().mockResolvedValue(undefined),
    generateRandomToken: jest.fn().mockReturnValue('ABCD1234'),
  };
  const config = new ConfigService({ NODE_ENV: nodeEnv, ...env });
  const service = new UsersService(
    prisma as unknown as PrismaService,
    mail as unknown as EmailService,
    security as unknown as SecurityUtil,
    config,
  );
  return { service, prisma, tx, mail, security };
}

describe('UsersService configuration', () => {
  it('fails at startup when WEB_URL is missing', () => {
    expect(() => buildService('development', {})).toThrow(/WEB_URL/);
  });
});

describe('UsersService.create', () => {
  it('links the verification email to the configured web URL', async () => {
    const { service, mail } = buildService('production');

    await service.create(dto);

    const html: string = mail.send.mock.calls[0][2];
    expect(html).toContain(`${WEB_URL}/auth/confirm?token=ABCD1234`);
    expect(html).not.toContain('localhost');
  });

  it('creates the user as ADMIN, with a hashed password and a token', async () => {
    const { service, tx } = buildService('development');

    const result = await service.create(dto);

    const data = tx.user.create.mock.calls[0][0].data;
    expect(data.role).toBe('ADMIN');
    expect(data.password).not.toBe(dto.password);
    expect(result.token).toBe('ABCD1234');
  });

  it.each(['USER', 'SELLER', 'OWNER', null])(
    'ignores role %p in the input and creates an ADMIN',
    async (role) => {
      const { service, tx } = buildService('development');
      const input = { ...dto, role } as RegisterDto;

      await service.create(input);

      expect(tx.user.create.mock.calls[0][0].data.role).toBe('ADMIN');
    },
  );

  it('rejects a duplicated email with 409 and creates nothing', async () => {
    const { service, prisma, tx } = buildService('development');
    prisma.user.findUnique.mockResolvedValue({ id: 'existing' });

    await expect(service.create(dto)).rejects.toBeInstanceOf(ConflictException);
    expect(tx.user.create).not.toHaveBeenCalled();
  });

  it('keeps a 400 from the email domain check instead of turning it into 500', async () => {
    const { service, security } = buildService('development');
    security.validateEmailDomain.mockRejectedValue(
      new BadRequestException('bad domain'),
    );

    await expect(service.create(dto)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('hides unexpected error details behind a generic 500', async () => {
    const { service, prisma } = buildService('development');
    prisma.$transaction.mockRejectedValue(
      new Error('connection string leaked'),
    );

    await expect(service.create(dto)).rejects.toThrow(
      new InternalServerErrorException('Registration failed'),
    );
  });

  it('in production, rolls back user, token and company and returns 503 when the email fails', async () => {
    const { service, prisma, tx, mail } = buildService('production');
    mail.send.mockRejectedValue(new Error('smtp down'));

    await expect(service.create(dto)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
    expect(prisma.$transaction).toHaveBeenCalledTimes(2);
    expect(tx.token.deleteMany).toHaveBeenCalledWith({
      where: { userId: 'u1' },
    });
    expect(tx.user.delete).toHaveBeenCalledWith({ where: { id: 'u1' } });
    expect(tx.company.delete).toHaveBeenCalledWith({ where: { id: 'c1' } });
  });

  it('in development, keeps the user and returns the code when the email fails', async () => {
    const { service, tx, mail } = buildService('development');
    mail.send.mockRejectedValue(new Error('smtp down'));

    const result = await service.create(dto);

    expect(result.token).toBe('ABCD1234');
    expect(tx.user.delete).not.toHaveBeenCalled();
    expect(tx.company.delete).not.toHaveBeenCalled();
  });
});

describe('UsersService.create (company)', () => {
  it('creates company and user in one transaction and links the user to it', async () => {
    const { service, prisma, tx } = buildService('development');

    const { user } = await service.create({ ...dto, companyName: 'Acme' });

    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(tx.company.create).toHaveBeenCalledWith({ data: { name: 'Acme' } });
    expect(tx.user.create.mock.calls[0][0].data.companyId).toBe('c1');
    expect(user.companyId).toBe('c1');
  });

  it('names the company after the user when companyName is missing', async () => {
    const { service, tx } = buildService('development');

    await service.create(dto);

    expect(tx.company.create).toHaveBeenCalledWith({ data: { name: 'Ana' } });
  });

  it('trims the company name', async () => {
    const { service, tx } = buildService('development');

    await service.create({ ...dto, companyName: '  Acme  ' });

    expect(tx.company.create).toHaveBeenCalledWith({ data: { name: 'Acme' } });
  });

  it('ignores a companyId in the input and uses the new company', async () => {
    const { service, tx } = buildService('development');
    const input = { ...dto, companyId: 'other-company' } as RegisterDto;

    await service.create(input);

    expect(tx.user.create.mock.calls[0][0].data.companyId).toBe('c1');
  });

  it('creates no company when the email is duplicated', async () => {
    const { service, prisma, tx } = buildService('development');
    prisma.user.findUnique.mockResolvedValue({ id: 'existing' });

    await expect(service.create(dto)).rejects.toBeInstanceOf(ConflictException);
    expect(tx.company.create).not.toHaveBeenCalled();
  });
});

describe('UsersService.findByEmail', () => {
  it('returns null when the user does not exist', async () => {
    const { service } = buildService('development');

    await expect(service.findByEmail('ghost@gmail.com')).resolves.toBeNull();
  });
});

describe('UsersService.saveAccessToken', () => {
  it('stores the token for the user', async () => {
    const { service, prisma } = buildService('development');
    const expiresAt = new Date();

    await service.saveAccessToken({ token: 't', userId: 'u1', expiresAt });

    expect(prisma.token.create).toHaveBeenCalledWith({
      data: { token: 't', userId: 'u1', expiresAt },
    });
  });
});
