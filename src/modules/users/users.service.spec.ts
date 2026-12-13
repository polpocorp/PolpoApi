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
    user: { create: jest.fn().mockResolvedValue({ id: 'u1', ...dto }) },
    token: { create: jest.fn().mockResolvedValue({ token: 'ABCD1234' }) },
  };
  const prisma = {
    user: { findUnique: jest.fn().mockResolvedValue(null), delete: jest.fn() },
    token: { deleteMany: jest.fn(), create: jest.fn() },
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

  it('creates the user with the default role, never one from the input', async () => {
    const { service, tx } = buildService('development');
    const input = { ...dto, role: 'ADMIN' } as RegisterDto;

    const result = await service.create(input);

    const data = tx.user.create.mock.calls[0][0].data;
    expect(data).not.toHaveProperty('role');
    expect(data.password).not.toBe(dto.password);
    expect(result.token).toBe('ABCD1234');
  });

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

  it('in production, rolls the user back and returns 503 when the email fails', async () => {
    const { service, prisma, mail } = buildService('production');
    mail.send.mockRejectedValue(new Error('smtp down'));

    await expect(service.create(dto)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
    expect(prisma.token.deleteMany).toHaveBeenCalledWith({
      where: { userId: 'u1' },
    });
    expect(prisma.user.delete).toHaveBeenCalledWith({ where: { id: 'u1' } });
  });

  it('in development, keeps the user and returns the code when the email fails', async () => {
    const { service, prisma, mail } = buildService('development');
    mail.send.mockRejectedValue(new Error('smtp down'));

    const result = await service.create(dto);

    expect(result.token).toBe('ABCD1234');
    expect(prisma.user.delete).not.toHaveBeenCalled();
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
