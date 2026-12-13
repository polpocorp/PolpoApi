import { ConfigService } from '@nestjs/config';
import { buildJwtOptions } from './jwt.config';

describe('buildJwtOptions', () => {
  it('uses JWT_SECRET with a 1h expiry', () => {
    const config = new ConfigService({ JWT_SECRET: 'from-env' });

    expect(buildJwtOptions(config)).toEqual({
      secret: 'from-env',
      signOptions: { expiresIn: '1h', algorithm: 'HS256' },
    });
  });

  it('fails fast when JWT_SECRET is missing', () => {
    const config = new ConfigService({});

    expect(() => buildJwtOptions(config)).toThrow(/JWT_SECRET/);
  });
});
