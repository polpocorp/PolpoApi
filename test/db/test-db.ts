import { PrismaClient } from '@prisma/client';
import { PrismaService } from '../../src/prisma/prisma.service';

function requireUrl(name: 'TEST_OWNER_URL' | 'TEST_APP_URL'): string {
  const url = process.env[name];
  if (!url)
    throw new Error(`${name} is missing: run these with npm run test:db`);
  return url;
}

// Owner of the tables: only to prepare and clean test data.
export function createOwnerClient(): PrismaClient {
  return new PrismaClient({ datasourceUrl: requireUrl('TEST_OWNER_URL') });
}

// The API's own PrismaService, connected as polpo_app like in production.
export async function connectAppPrisma(poolSize = 5): Promise<PrismaService> {
  process.env.DATABASE_URL = `${requireUrl('TEST_APP_URL')}?connection_limit=${poolSize}`;
  const prisma = new PrismaService();
  await prisma.$connect();
  return prisma;
}
