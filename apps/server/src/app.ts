import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import Fastify from 'fastify';
import helmet from '@fastify/helmet';
import fastifyStatic from '@fastify/static';
import rateLimit from '@fastify/rate-limit';
import type { Db } from './db';
import { adminRoutes, audiusUsage } from './admin';
import { describeRoutes, type Interpret } from './describe';
import { readIndex, tapeRoutes } from './tapes';

const webDist = fileURLToPath(new URL('../../web/dist', import.meta.url));

type Options = {
  logger?: boolean; db?: Db; adminPassword?: string; audiusUsage?: typeof audiusUsage;
  interpret?: Interpret; describeCap?: number;
};
export function buildApp({ logger = false, db, adminPassword, audiusUsage: usage, interpret, describeCap = 500 }: Options = {}) {
  const app = Fastify({ logger, trustProxy: true });

  app.register(helmet, {
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        // Audius artwork and streams come from many content nodes. ponytail: tighten to a host list once known.
        imgSrc: ["'self'", 'data:', 'https:'],
        mediaSrc: ["'self'", 'https:'],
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
  if (db) app.register(tapeRoutes, { db, indexHtml: readIndex(`${webDist}/index.html`) });
  if (db) app.register(adminRoutes, { db, password: adminPassword, usage });
  app.register(describeRoutes, { interpret, cap: describeCap });

  // Unbuilt routes answer 501 until their part is done.
  app.all('/api/*', async (_req, reply) => reply.status(501).send({ error: 'Not implemented' }));

  if (existsSync(webDist)) {
    app.register(fastifyStatic, { root: webDist });
    // The web app routes itself: send index.html for any page path.
    app.setNotFoundHandler((_req, reply) => reply.sendFile('index.html'));
  }

  return app;
}
