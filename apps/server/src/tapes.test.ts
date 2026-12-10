import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from './app';
import { schema, type Db } from './db';

let db: Db;
beforeAll(async () => {
  db = drizzle(new PGlite(), { schema }) as unknown as Db;
  await migrate(db as never, { migrationsFolder: new URL('../drizzle', import.meta.url).pathname });
});

const tape = { trackId: 'QVkPv', sleeve: 'rose', shell: 'ocean', words: 'Summer song', note: 'Made me think of you', fromName: 'Juan', toName: 'Sam', ageConfirmed: true };
const make = (app: ReturnType<typeof buildApp>, body: object = tape) => app.inject({ method: 'POST', url: '/api/tapes', payload: body });

describe('tapes', () => {
  it('saves a tape and gives back an unguessable id', async () => {
    const res = await make(buildApp({ db }));
    expect(res.statusCode).toBe(201);
    expect(res.json().id).toMatch(/^[A-Za-z0-9_-]{16}$/);
  });

  it('shows the tape to anyone with the link, without emails', async () => {
    const app = buildApp({ db });
    const { id } = (await make(app, { ...tape, fromEmail: 'juan@example.com', toEmail: 'sam@example.com' })).json();
    const got = await app.inject(`/api/tapes/${id}`);
    expect(got.json()).toMatchObject({ id, trackId: 'QVkPv', note: 'Made me think of you', toName: 'Sam' });
    expect(got.body).not.toContain('example.com');
  });

  it('refuses a last name with the reason', async () => {
    const res = await make(buildApp({ db }), { ...tape, toName: 'Sam Smith' });
    expect(res.statusCode).toBe(400);
    expect(res.json()).toEqual({ error: 'First name only, no last name', field: 'toName' });
  });

  it('answers 404 for unknown or malformed ids', async () => {
    const app = buildApp({ db });
    expect((await app.inject('/api/tapes/nope1234nope1234')).statusCode).toBe(404);
    expect((await app.inject('/api/tapes/%3Cscript%3E')).statusCode).toBe(404);
  });

  it('limits how many tapes one address can make', async () => {
    const app = buildApp({ db });
    const codes = [];
    for (let i = 0; i < 21; i++) codes.push((await make(app)).statusCode);
    expect(codes.slice(0, 20).every((c) => c === 201)).toBe(true);
    expect(codes[20]).toBe(429);
  });

  it('draws a PNG preview', async () => {
    const app = buildApp({ db });
    const { id } = (await make(app)).json();
    const res = await app.inject(`/api/tapes/${id}/preview.png`);
    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toBe('image/png');
    expect(res.rawPayload.subarray(1, 4).toString()).toBe('PNG');
  }, 20000);
});
