import {
  createParamDecorator,
  ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';

function hasCompanyId(user: unknown): user is { companyId: string } {
  return (
    typeof user === 'object' &&
    user !== null &&
    typeof (user as { companyId?: unknown }).companyId === 'string'
  );
}

// Reads companyId from the verified token (request.user), never from the body.
export function extractCurrentCompany(
  _data: unknown,
  context: ExecutionContext,
): string {
  const { user } = context.switchToHttp().getRequest<{ user?: unknown }>();
  if (!hasCompanyId(user)) {
    throw new UnauthorizedException('Token without company');
  }
  return user.companyId;
}

export const CurrentCompany = createParamDecorator(extractCurrentCompany);
