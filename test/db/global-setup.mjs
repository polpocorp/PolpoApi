// Starts a throwaway PostgreSQL on 127.0.0.1 and applies the real migrations.
// .mjs because embedded-postgres is ESM only. It never reads the URLs in .env.
import { execFileSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import EmbeddedPostgres from 'embedded-postgres';

const PASSWORD = 'local-test-only';

function findFreePort() {
  return new Promise((resolve, reject) => {
    const server = createServer().once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });
}

async function query(server, database, sql) {
  const client = server.getPgClient(database, '127.0.0.1');
  await client.connect();
  try {
    await client.query(sql);
  } finally {
    await client.end();
  }
}

function migrate(url) {
  const prismaCli = createRequire(import.meta.url).resolve(
    'prisma/build/index.js',
  );
  execFileSync(process.execPath, [prismaCli, 'migrate', 'deploy'], {
    env: { ...process.env, DATABASE_URL: url, DIRECT_URL: url },
    stdio: 'pipe',
  });
}

export default async function globalSetup() {
  const port = await findFreePort();
  const server = new EmbeddedPostgres({
    databaseDir: mkdtempSync(join(tmpdir(), 'polpo-pg-')),
    port,
    password: PASSWORD,
    persistent: false,
    initdbFlags: ['--encoding=UTF8', '--locale=C'],
    postgresFlags: ['-c', 'listen_addresses=127.0.0.1'],
    autoRehydrateSymlinks: true,
    onLog: () => undefined,
    onError: () => undefined,
  });
  const urlFor = (role) =>
    `postgresql://${role}:${PASSWORD}@127.0.0.1:${port}/polpo_test`;
  await server.initialise();
  await server.start();
  globalThis.testPostgres = server;
  try {
    // Like on Neon, the owner that migrates is not a superuser.
    await query(
      server,
      'postgres',
      `CREATE ROLE polpo_owner LOGIN CREATEROLE PASSWORD '${PASSWORD}'`,
    );
    await query(
      server,
      'postgres',
      'CREATE DATABASE polpo_test OWNER polpo_owner',
    );
    migrate(urlFor('polpo_owner'));
    // The step a person does by hand on Neon.
    await query(
      server,
      'polpo_test',
      `ALTER ROLE polpo_app LOGIN PASSWORD '${PASSWORD}'`,
    );
  } catch (error) {
    await server.stop();
    throw error;
  }
  process.env.TEST_OWNER_URL = urlFor('polpo_owner');
  process.env.TEST_APP_URL = urlFor('polpo_app');
  process.env.TEST_BYPASS_URL = urlFor('postgres');
}
