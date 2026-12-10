import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';
import { buildApp } from './app';

const { DATABASE_URL, PORT = '3000' } = process.env;

if (DATABASE_URL) {
  const sql = postgres(DATABASE_URL, { max: 1 });
  await migrate(drizzle(sql), { migrationsFolder: new URL('../drizzle', import.meta.url).pathname });
  await sql.end();
} else {
  console.warn('DATABASE_URL not set: skipping migrations');
}

const app = buildApp({ logger: true });
await app.listen({ port: Number(PORT), host: '0.0.0.0' });
