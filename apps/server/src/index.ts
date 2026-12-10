import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';
import { buildApp } from './app';
import { schema } from './db';

const { DATABASE_URL, PORT = '3000' } = process.env;

let db;
if (DATABASE_URL) {
  db = drizzle(postgres(DATABASE_URL, { max: 10 }), { schema });
  await migrate(db, { migrationsFolder: new URL('../drizzle', import.meta.url).pathname });
} else {
  console.warn('DATABASE_URL not set: no database, tape routes are off');
}

const app = buildApp({ logger: true, db });
await app.listen({ port: Number(PORT), host: '0.0.0.0' });
