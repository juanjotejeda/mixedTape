// Tables from docs/prd.md T-1. Store nothing more than this.
import { boolean, jsonb, pgEnum, pgTable, serial, text, timestamp, varchar } from 'drizzle-orm/pg-core';

export const tapeStatus = pgEnum('tape_status', ['finished', 'disabled']);
export const eventType = pgEnum('event_type', ['delivered', 'opened', 'played', 'replied']);

export const tapes = pgTable('tapes', {
  id: varchar('id', { length: 32 }).primaryKey(), // random, unguessable public id
  status: tapeStatus('status').notNull().default('finished'),
  trackId: varchar('track_id', { length: 64 }).notNull(), // Audius id only: no title or artwork
  sleeve: varchar('sleeve', { length: 16 }).notNull(),
  shell: varchar('shell', { length: 16 }).notNull(),
  words: varchar('words', { length: 40 }).notNull().default(''),
  note: varchar('note', { length: 2000 }).notNull().default(''),
  label: varchar('label', { length: 16 }).notNull().default('cream'), // cassette label colour id
  decor: jsonb('decor').$type<{ k: 's' | 't'; v: string; x: number; y: number; r: number; s: number }[]>().notNull().default([]), // stickers and words on the cassette
  fromName: varchar('from_name', { length: 30 }).notNull(),
  toName: varchar('to_name', { length: 30 }).notNull(),
  fromEmail: varchar('from_email', { length: 254 }), // erased 30 days after sending
  toEmail: varchar('to_email', { length: 254 }), // only if emailed; erased 30 days after sending
  emailed: boolean('emailed').notNull().default(false),
  replyTo: varchar('reply_to', { length: 32 }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  confirmedAt: timestamp('confirmed_at', { withTimezone: true }),
  firstPlayedAt: timestamp('first_played_at', { withTimezone: true }),
});

export const confirmTokens = pgTable('confirm_tokens', {
  tokenHash: varchar('token_hash', { length: 64 }).primaryKey(), // sha-256 hex; the token itself is never stored
  tapeId: varchar('tape_id', { length: 32 }).notNull().references(() => tapes.id, { onDelete: 'cascade' }),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  usedAt: timestamp('used_at', { withTimezone: true }),
});

// No IP, no device id, no user.
export const tapeEvents = pgTable('tape_events', {
  id: serial('id').primaryKey(),
  tapeId: varchar('tape_id', { length: 32 }).notNull().references(() => tapes.id, { onDelete: 'cascade' }),
  type: eventType('type').notNull(),
  at: timestamp('at', { withTimezone: true }).notNull().defaultNow(),
});

export const reports = pgTable('reports', {
  id: serial('id').primaryKey(),
  tapeId: varchar('tape_id', { length: 32 }).notNull().references(() => tapes.id, { onDelete: 'cascade' }),
  reason: text('reason').notNull(),
  at: timestamp('at', { withTimezone: true }).notNull().defaultNow(),
  handled: boolean('handled').notNull().default(false),
});
