import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';
import { audiusUsage } from './admin';
import { buildApp } from './app';
import { ORIGIN } from '@mixedtape/shared';
import { schema } from './db';
import { ses } from './mail';
import { checkSongs } from './songcheck';

const { DATABASE_URL, PORT = '3000', ADMIN_PASSWORD, SITE_PASSWORD, AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, AWS_REGION, RAILWAY_PUBLIC_DOMAIN } = process.env;

let db;
if (DATABASE_URL) {
  db = drizzle(postgres(DATABASE_URL, { max: 10 }), { schema });
  await migrate(db, { migrationsFolder: new URL('../drizzle', import.meta.url).pathname });
} else {
  console.warn('DATABASE_URL not set: no database, tape routes are off');
}

// Links in emails point to our own address, set here and never taken from a request. The locked test site without an email service shows the log-in link on the page.
const post = AWS_ACCESS_KEY_ID && AWS_SECRET_ACCESS_KEY ? ses(AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, AWS_REGION) : undefined;
const mail = { post, show: !!SITE_PASSWORD && !post, site: SITE_PASSWORD && RAILWAY_PUBLIC_DOMAIN ? `https://${RAILWAY_PUBLIC_DOMAIN}` : ORIGIN };
const app = buildApp({ logger: true, db, adminPassword: ADMIN_PASSWORD, sitePassword: SITE_PASSWORD, mail, audiusUsage });
await app.listen({ port: Number(PORT), host: '0.0.0.0' });

// Once a week, and a minute after every start: which songs no longer play. One question to Audius per 50 songs.
if (db) {
  const at = db, look = () => void checkSongs(at).catch((e) => app.log.error(e));
  setTimeout(look, 60_000).unref();
  setInterval(look, 7 * 864e5).unref();
}
