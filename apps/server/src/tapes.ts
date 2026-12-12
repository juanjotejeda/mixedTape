import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { and, eq, isNull } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { newTape } from '@mixedtape/shared';
import { schema, type Db } from './db';
import { renderPreview } from './preview';

const { tapes, tapeEvents, reports } = schema;
const ID = /^[A-Za-z0-9_-]{1,32}$/;
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** What anyone with the link may see. Never the emails. */
async function publicTape(db: Db, id: string) {
  if (!ID.test(id)) return null;
  const [t] = await db.select().from(tapes).where(eq(tapes.id, id)).limit(1);
  if (!t || t.status !== 'finished') return null;
  return { id: t.id, trackId: t.trackId, sleeve: t.sleeve, shell: t.shell, words: t.words, note: t.note, label: t.label, decor: t.decor, fromName: t.fromName, toName: t.toName, played: t.firstPlayedAt !== null };
}

export async function tapeRoutes(app: FastifyInstance, { db, indexHtml }: { db: Db; indexHtml?: string }) {
  app.post('/api/tapes', { config: { rateLimit: { max: 20, timeWindow: '1 hour' } } }, async (req, reply) => {
    const parsed = newTape.safeParse(req.body);
    if (!parsed.success) return reply.status(400).send({ error: parsed.error.issues[0].message, field: parsed.error.issues[0].path.join('.') });
    const v = parsed.data;
    const id = randomBytes(12).toString('base64url'); // 16 characters, unguessable
    const answers = v.replyTo ? await publicTape(db, v.replyTo) : null;
    await db.insert(tapes).values({
      id, trackId: v.trackId, sleeve: v.sleeve, shell: v.shell, words: v.words, note: v.note, label: v.label, decor: v.decor,
      fromName: v.fromName, toName: v.toName, replyTo: answers?.id ?? null,
    });
    if (answers) await db.insert(tapeEvents).values({ tapeId: answers.id, type: 'replied' });
    return reply.status(201).send({ id });
  });

  app.get<{ Params: { id: string } }>('/api/tapes/:id', async (req, reply) => {
    const t = await publicTape(db, req.params.id);
    return t ?? reply.status(404).send({ error: 'This tape isn’t here.' });
  });

  // What the friend did with the tape. No IP, no device: just the kind and the time.
  app.post<{ Params: { id: string }; Body: { type?: string } }>('/api/tapes/:id/events', { config: { rateLimit: { max: 60, timeWindow: '1 hour' } } }, async (req, reply) => {
    const type = req.body?.type;
    if (type !== 'opened' && type !== 'played') return reply.status(400).send({ error: 'Unknown event' });
    const t = await publicTape(db, req.params.id);
    if (!t) return reply.status(404).send({ error: 'Not found' });
    await db.insert(tapeEvents).values({ tapeId: t.id, type });
    if (type === 'played') await db.update(tapes).set({ firstPlayedAt: new Date() }).where(and(eq(tapes.id, t.id), isNull(tapes.firstPlayedAt)));
    return reply.status(204).send();
  });

  app.post<{ Params: { id: string }; Body: { reason?: string } }>('/api/tapes/:id/report', { config: { rateLimit: { max: 5, timeWindow: '1 hour' } } }, async (req, reply) => {
    const reason = String(req.body?.reason ?? '').trim().slice(0, 500);
    if (!reason) return reply.status(400).send({ error: 'Tell us what’s wrong' });
    const t = await publicTape(db, req.params.id);
    if (!t) return reply.status(404).send({ error: 'Not found' });
    await db.insert(reports).values({ tapeId: t.id, reason });
    return reply.status(201).send({ ok: true });
  });

  // Finished tapes never change, so their picture can be cached for good.
  const pngs = new Map<string, Buffer>(); // ponytail: in-memory, unbounded; swap for an LRU or disk cache if memory grows
  app.get<{ Params: { id: string } }>('/api/tapes/:id/preview.png', async (req, reply) => {
    const t = await publicTape(db, req.params.id);
    if (!t) return reply.status(404).send({ error: 'Not found' });
    let png = pngs.get(t.id);
    if (!png) { png = await renderPreview(t); pngs.set(t.id, png); }
    return reply.type('image/png').header('cache-control', 'public, max-age=31536000, immutable')
      .header('cross-origin-resource-policy', 'cross-origin').send(png); // chat apps load it from their own site
  });

  // The smart link: the web app's page, plus the tags chat apps read for the preview.
  app.get<{ Params: { id: string } }>('/t/:id', async (req, reply) => {
    if (!indexHtml) return reply.callNotFound();
    const t = await publicTape(db, req.params.id);
    if (!t) return reply.type('text/html').send(indexHtml);
    const base = `${req.protocol}://${req.host}`;
    const title = esc(`A tape for ${t.toName}, from ${t.fromName}`);
    const tags = `<meta property="og:title" content="${title}">
    <meta property="og:description" content="Open it to play the song.">
    <meta property="og:image" content="${base}/api/tapes/${t.id}/preview.png">
    <meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
    <meta property="og:url" content="${base}/t/${t.id}"><meta property="og:type" content="website">
    <meta name="twitter:card" content="summary_large_image">`;
    return reply.type('text/html').send(indexHtml.replace('</head>', `${tags}\n</head>`).replace(/<title>.*<\/title>/, `<title>${title}</title>`));
  });
}

export const readIndex = (file: string) => (existsSync(file) ? readFileSync(file, 'utf8') : undefined);
