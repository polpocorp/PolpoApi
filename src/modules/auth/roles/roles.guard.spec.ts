import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RolesGuard } from './roles.guard';

function contextFor(user: unknown) {
  return {
    getHandler: () => undefined,
    getClass: () => undefined,
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
  } as unknown as ExecutionContext;
}

function guardRequiring(roles: string[] | undefined) {
  const reflector = { getAllAndOverride: () => roles } as unknown as Reflector;
  return new RolesGuard(reflector);
}

describe('RolesGuard', () => {
  it('allows a user whose role is required', () => {
    const guard = guardRequiring(['ADMIN']);
    expect(guard.canActivate(contextFor({ sub: 'u1', role: 'ADMIN' }))).toBe(
      true,
    );
  });

  it('denies a user whose role is not required', () => {
    const guard = guardRequiring(['ADMIN']);
    expect(guard.canActivate(contextFor({ sub: 'u1', role: 'USER' }))).toBe(
      false,
    );
  });

  it('denies a request without user', () => {
    const guard = guardRequiring(['ADMIN']);
    expect(guard.canActivate(contextFor(undefined))).toBe(false);
  });

  it('allows any request when the route requires no role', () => {
    const guard = guardRequiring(undefined);
    expect(guard.canActivate(contextFor(undefined))).toBe(true);
  });
});
