import { ConfigService } from '@nestjs/config';
import { JwtModuleOptions } from '@nestjs/jwt';

export const ACCESS_TOKEN_TTL_MS = 60 * 60 * 1000;

export function buildJwtOptions(config: ConfigService): JwtModuleOptions {
  return {
    secret: config.getOrThrow<string>('JWT_SECRET'),
    signOptions: { expiresIn: '1h', algorithm: 'HS256' },
  };
}
