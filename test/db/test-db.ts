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

// Policy every table with company data must have.
export async function protectByCompany(owner: PrismaClient, table: string) {
  const isOwnCompany = `company_id = (SELECT nullif(current_setting('app.company_id', true), '')::uuid)`;
  await owner.$executeRawUnsafe(
    `ALTER TABLE ${table} ENABLE ROW LEVEL SECURITY`,
  );
  await owner.$executeRawUnsafe(
    `CREATE POLICY company_isolation ON ${table} TO polpo_app USING (${isOwnCompany}) WITH CHECK (${isOwnCompany})`,
  );
}
