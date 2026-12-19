import { ModulesContainer } from '@nestjs/core';
import { InstanceWrapper } from '@nestjs/core/injector/instance-wrapper';
import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from '../app.module';
import { PrismaService } from './prisma.service';

// Services that inject PrismaService today (UsersService and CompanyDbService).
const MIN_PRISMA_DEPENDENTS = 2;

function listProviderEntries(
  container: ModulesContainer,
): [unknown, InstanceWrapper][] {
  return [...container.values()].flatMap((module) => [
    ...module.providers.entries(),
  ]);
}

function dependsOnPrisma(wrapper: InstanceWrapper): boolean {
  if (typeof wrapper.metatype !== 'function') return false;
  const paramTypes: unknown[] =
    Reflect.getMetadata('design:paramtypes', wrapper.metatype) ?? [];
  return paramTypes.includes(PrismaService);
}

function holdsInstance(owner: unknown, expected: unknown): boolean {
  if (typeof owner !== 'object' || owner === null) return false;
  return Object.values(owner).some((value) => value === expected);
}

describe('PrismaModule (single instance)', () => {
  const originalEnv = { ...process.env };
  let app: TestingModule;
  let entries: [unknown, InstanceWrapper][];

  beforeAll(async () => {
    process.env.JWT_SECRET = 'test-secret';
    process.env.WEB_URL = 'http://localhost';
    // compile() builds the DI graph without running onModuleInit,
    // so no database connection is opened.
    app = await Test.createTestingModule({ imports: [AppModule] }).compile();
    entries = listProviderEntries(app.get(ModulesContainer));
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it('registers PrismaService in exactly one module', () => {
    const registrations = entries.filter(([token]) => token === PrismaService);
    expect(registrations).toHaveLength(1);
  });

  it('injects that same instance into every service that depends on it', () => {
    const shared = app.get(PrismaService);
    const dependents = entries
      .map(([, wrapper]) => wrapper)
      .filter(dependsOnPrisma);

    expect(dependents.length).toBeGreaterThanOrEqual(MIN_PRISMA_DEPENDENTS);
    dependents.forEach((wrapper) =>
      expect(holdsInstance(wrapper.instance, shared)).toBe(true),
    );
  });
});
