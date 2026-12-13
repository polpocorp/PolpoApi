import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { JwtAuthGuard } from './jwt-auth.guard';

const jwt = new JwtService({ secret: 'test-secret' });
const guard = new JwtAuthGuard(new Reflector(), jwt);

function contextWith(authorization?: string) {
  const req: { headers: { authorization?: string }; user?: unknown } = {
    headers: { authorization },
  };
  const context = {
    getHandler: () => () => undefined,
    switchToHttp: () => ({ getRequest: () => req }),
  } as unknown as ExecutionContext;
  return { context, req };
}

describe('JwtAuthGuard', () => {
  it('lets a valid token through and exposes its payload as request.user', async () => {
    const token = jwt.sign({ sub: 'u1', role: 'USER' });
    const { context, req } = contextWith(`Bearer ${token}`);

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(req.user).toMatchObject({ sub: 'u1', role: 'USER' });
  });

  it('rejects a request without token with 401', async () => {
    const { context } = contextWith();
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('rejects a malformed token with 401', async () => {
    const { context } = contextWith('Bearer abc.def.ghi');
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('rejects an expired token with 401', async () => {
    const expired = jwt.sign({
      sub: 'u1',
      exp: Math.floor(Date.now() / 1000) - 60,
    });
    const { context } = contextWith(`Bearer ${expired}`);
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('rejects a token signed with another secret with 401', async () => {
    const forged = new JwtService({ secret: 'other' }).sign({
      sub: 'u1',
      role: 'ADMIN',
    });
    const { context } = contextWith(`Bearer ${forged}`);
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });
});
