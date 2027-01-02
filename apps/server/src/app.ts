import { createHash, timingSafeEqual } from 'node:crypto';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import Fastify from 'fastify';
import helmet from '@fastify/helmet';
import fastifyStatic from '@fastify/static';
import rateLimit from '@fastify/rate-limit';
import { accountRoutes, type Mailing } from './accounts';
import type { Db } from './db';
import { adminRoutes, audiusUsage } from './admin';
import { budget, nextMonth } from './budget';
import { anyPile, ORIGIN, PAGES, urlFor } from '@mixedtape/shared';
import { llms, robots, sitemap, withPage } from './seo';
import { publicMixes } from './tapes';
import { readIndex, tapeRoutes } from './tapes';
import { clipRoutes, type Ask } from './clips';

const webDist = fileURLToPath(new URL('../../web/dist', import.meta.url));

/** The home page with its list picked. The address must match the page's own request exactly, or the browser asks twice. */
export function withStart(html: string, key: string) {
  const esc = (v: string) => v.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
  return html.replace('<head>', () => `<head>\n    <meta name="start" content="${esc(key)}">${key && `\n    <link rel="preload" as="fetch" crossorigin="anonymous" href="${esc(urlFor(key))}">`}`);
}

type Options = { logger?: boolean; db?: Db; adminPassword?: string; sitePassword?: string; mail?: Mailing; audiusUsage?: typeof audiusUsage; ask?: Ask };
export function buildApp({ logger = false, db, adminPassword, sitePassword, mail = { site: ORIGIN }, audiusUsage: usage, ask }: Options = {}) {
  const app = Fastify({ logger, trustProxy: true });

  // Staging only (SITE_PASSWORD set): the whole site sits behind the browser's login box and stays out of search engines.
  // Open: the health check, and admin calls (they carry their own Bearer password, which admin checks).
  if (sitePassword) {
    const sha = (s: string) => createHash('sha256').update(s).digest(), want = sha(sitePassword);
    app.addHook('onRequest', async (req, reply) => {
      reply.header('x-robots-tag', 'noindex');
      const auth = req.headers.authorization ?? '', path = req.url.split('?')[0];
      if (path === '/api/health' || (path.startsWith('/api/admin') && auth.startsWith('Bearer '))) return;
      const basic = /^Basic (.+)$/.exec(auth)?.[1];
      const pass = basic ? Buffer.from(basic, 'base64').toString().split(':').slice(1).join(':') : null;
      if (pass === null || !timingSafeEqual(sha(pass), want))
        return reply.status(401).header('www-authenticate', 'Basic realm="mymixtape.fun staging"').send('Login needed');
    });
  }

  app.register(helmet, {
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", 'https://www.googletagmanager.com', 'https://umami-production-ea6561a4.up.railway.app'], // Google Tag Manager (only after cookie consent); Umami (cookie-free)
        // Audius artwork and streams come from many content nodes. ponytail: tighten to a host list once known.
        imgSrc: ["'self'", 'data:', 'https:'],
        mediaSrc: ["'self'", 'https:', 'blob:'], // blob: the sender listens back to their voice message
        connectSrc: ["'self'", 'https://api.audius.co', 'https:'],
        fontSrc: ["'self'"], // self-hosted fonts only (GDPR)
        frameAncestors: ["'none'"],
      },
    },
    strictTransportSecurity: { maxAge: 31536000, includeSubDomains: true },
  });

  // Never leak internals.
  app.setErrorHandler<Error & { statusCode?: number }>((err, req, reply) => {
    req.log.error(err);
    const status = err.statusCode && err.statusCode < 500 ? err.statusCode : 500;
    reply.status(status).send({ error: status === 500 ? 'Something went wrong' : err.message });
  });

  app.register(rateLimit, { global: false });

  app.get('/api/health', async () => ({ ok: true }));
  // Unknown usage unless given one (index.ts passes the real check), so tests never call Audius.
  const check = budget(usage ?? (async () => null));
  app.get('/api/status', async () => ({ locked: (await check()).level === 'locked', back: nextMonth() }));
  if (db) app.register(accountRoutes, { db, mail });
  if (db) app.register(tapeRoutes, { db, mail, check, indexHtml: readIndex(`${webDist}/index.html`) });
  if (db) app.register(clipRoutes, { db, mail, ask });
  if (db) app.register(adminRoutes, { db, password: adminPassword, check });

  // Unbuilt routes answer 501 until their part is done.
  app.all('/api/*', async (_req, reply) => reply.status(501).send({ error: 'Not implemented' }));

  if (existsSync(webDist)) {
    // Built files carry a hash in their name, so a changed file gets a new name: browsers can keep them for good.
    app.register(fastifyStatic, { root: webDist, preCompressed: true, setHeaders: (reply, path) => {
      if (path.startsWith(`${webDist}/assets/`)) reply.header('cache-control', 'public, max-age=31536000, immutable');
    } });
    // While the site is open, the song picker arrives with its genre picked and the browser already fetching that list; the home page only learns it's open.
    // Audius slow to say how much budget is left: send the plain page, which asks by itself.
    const index = readIndex(`${webDist}/index.html`)!, start = { '/': () => '', '/songs': anyPile };
    for (const [path, pick] of Object.entries(start)) { const html = withPage(index, path); app.get<{ Querystring: { see?: string } }>(path, async (req, reply) => {
      const page = path === '/' && req.query.see === 'mixtapes' ? withPage(index, '/?see=mixtapes', db && (await publicMixes(db))) : html; // the list of mixtapes is a page of its own
      const open = (await Promise.race([check(), new Promise<null>((ok) => setTimeout(ok, 300, null))]))?.level;
      return reply.type('text/html').header('cache-control', 'no-cache').send(open && open !== 'locked' ? withStart(page, pick()) : page);
    }); }
    // The home page's link preview: chat apps show it from their own site.
    app.get('/og.jpg', (_req, reply) => reply.header('cross-origin-resource-policy', 'cross-origin').header('cache-control', 'public, max-age=86400').sendFile('og.jpg'));
    const quiet = (html: string) => html.replace(/<script[^>]*umami[^>]*><\/script>/, ''); // no visit counting where the address holds a secret
    for (const path of Object.keys(PAGES)) if (!(path in start) && !path.includes('?')) {
      const html = withPage(index, path);
      app.get<{ Querystring: { stop?: string } }>(path, (req, reply) => reply.type('text/html').header('cache-control', 'no-cache').send(req.query.stop ? quiet(html) : html)); // stop: an artist's link to take a yes back
    }
    app.get('/robots.txt', (_req, reply) => reply.type('text/plain').send(robots));
    app.get('/sitemap.xml', async (_req, reply) => reply.type('application/xml').send(sitemap(db && (await publicMixes(db)))));
    app.get('/llms.txt', (_req, reply) => reply.type('text/plain; charset=utf-8').send(llms));
    // The web app routes itself: any other path gets index.html, and stays out of search engines. Only the app's own pages are a 200.
    const unseen = quiet(index); // the log-in link is secret
    app.setNotFoundHandler((req, reply) => {
      const path = req.url.split('?')[0].replace(/(.)\/+$/, '$1');
      if (path in PAGES) return reply.redirect(path, 301);
      return reply.status(/^\/(make|sent|tapes|login|signup|account|news|admin|t\/[\w-]{1,32}|artist\/\w{1,32})$/.test(path) ? 200 : 404)
        .type('text/html').header('cache-control', 'no-cache').header('x-robots-tag', 'noindex').send(path === '/login' || path === '/news' ? unseen : index);
    });
  }

  return app;
}
