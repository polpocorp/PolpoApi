import { UsersService } from './users.service';
import { PrismaService } from 'src/prisma/prisma.service';
import { EmailService } from '../email/email.service';
import { SecurityUtil } from 'src/utils/security/security.util';

function buildService() {
  const prisma = {
    user: { findUnique: jest.fn().mockResolvedValue(null) },
    token: { create: jest.fn() },
  };
  const service = new UsersService(
    prisma as unknown as PrismaService,
    {} as EmailService,
    {} as SecurityUtil,
  );
  return { service, prisma };
}

describe('UsersService.findByEmail', () => {
  it('returns null when the user does not exist', async () => {
    const { service } = buildService();

    await expect(service.findByEmail('ghost@gmail.com')).resolves.toBeNull();
  });
});

describe('UsersService.saveAccessToken', () => {
  it('stores the token for the user', async () => {
    const { service, prisma } = buildService();
    const expiresAt = new Date();

    await service.saveAccessToken({ token: 't', userId: 'u1', expiresAt });

    expect(prisma.token.create).toHaveBeenCalledWith({
      data: { token: 't', userId: 'u1', expiresAt },
    });
  });
});
