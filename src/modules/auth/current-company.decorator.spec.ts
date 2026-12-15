import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { extractCurrentCompany } from './current-company.decorator';
import { JwtAuthGuard } from './jwt-auth.guard';

const jwt = new JwtService({ secret: 'test-secret' });
const guard = new JwtAuthGuard(new Reflector(), jwt);

function contextWith(req: object): ExecutionContext {
  return {
    getHandler: () => () => undefined,
    switchToHttp: () => ({ getRequest: () => req }),
  } as unknown as ExecutionContext;
}

async function companyFromToken(token: string, body: object = {}) {
  const req = { headers: { authorization: `Bearer ${token}` }, body };
  const context = contextWith(req);
  await guard.canActivate(context);
  return extractCurrentCompany(undefined, context);
}

describe('CurrentCompany', () => {
  it('returns the companyId of the authenticated user', () => {
    const context = contextWith({ user: { companyId: 'company-a' } });

    expect(extractCurrentCompany(undefined, context)).toBe('company-a');
  });

  it.each([
    ['there is no user', {}],
    ['the user has no companyId', { user: { sub: 'u1' } }],
    ['the companyId is not a string', { user: { companyId: 42 } }],
  ])('rejects with 401 when %s', (_case, req) => {
    expect(() => extractCurrentCompany(undefined, contextWith(req))).toThrow(
      UnauthorizedException,
    );
  });

  it('gives each user the company in their own token (company A vs B)', async () => {
    const tokenA = jwt.sign({ sub: 'u1', companyId: 'company-a' });
    const tokenB = jwt.sign({ sub: 'u2', companyId: 'company-b' });

    await expect(companyFromToken(tokenA)).resolves.toBe('company-a');
    await expect(companyFromToken(tokenB)).resolves.toBe('company-b');
  });

  it('ignores a companyId sent in the body', async () => {
    const tokenA = jwt.sign({ sub: 'u1', companyId: 'company-a' });

    await expect(
      companyFromToken(tokenA, { companyId: 'company-b' }),
    ).resolves.toBe('company-a');
  });
});
