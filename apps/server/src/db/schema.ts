// Tables from docs/prd.md T-1. Store nothing more than this.
import type { Style } from '@mixedtape/shared';
import { boolean, customType, integer, jsonb, pgEnum, pgTable, real, serial, text, timestamp, varchar } from 'drizzle-orm/pg-core';

const bytea = customType<{ data: Buffer; driverData: Buffer | Uint8Array }>({ dataType: () => 'bytea', fromDriver: (v) => Buffer.from(v) });

export const tapeStatus = pgEnum('tape_status', ['finished', 'disabled']);
export const eventType = pgEnum('event_type', ['delivered', 'opened', 'played', 'replied']);

export const tapes = pgTable('tapes', {
  id: varchar('id', { length: 32 }).primaryKey(), // random, unguessable public id
  status: tapeStatus('status').notNull().default('finished'),
  trackId: varchar('track_id', { length: 64 }).notNull(), // Audius id only: no title or artwork
  tracks: jsonb('tracks').$type<string[]>().notNull().default([]), // a mixtape's songs in order (trackId is the first); empty: a one-song tape
  isPublic: boolean('is_public').notNull().default(false), // a mixtape anyone can find on the home page
  keyHash: varchar('key_hash', { length: 64 }), // sha-256 of the key kept in the maker's browser: lets them take it off the home page or delete it
  sleeve: varchar('sleeve', { length: 16 }).notNull(),
  shell: varchar('shell', { length: 16 }).notNull(),
  words: varchar('words', { length: 40 }).notNull().default(''),
  note: varchar('note', { length: 2000 }).notNull().default(''),
  label: varchar('label', { length: 16 }).notNull().default('cream'), // cassette label colour id
  hue: integer('hue'), // body colour the sender chose on the slider, 0–359, or BLACK/WHITE; null: the cover's colour
  clear: integer('clear'), // how see-through the plastic is, 0 solid – 100 clear; null: the usual tint
  sticker: boolean('sticker').notNull().default(true), // the printed label on the cassette
  style: jsonb('style').$type<Style>(), // label design, handwriting, drawing, paper; null: the classic one
  decor: jsonb('decor').$type<{ k: 's' | 't'; v: string; x: number; y: number; r: number; s: number }[]>().notNull().default([]), // stickers and words on the cassette
  fromName: varchar('from_name', { length: 30 }).notNull(),
  toName: varchar('to_name', { length: 30 }).notNull(),
  madeBy: varchar('made_by', { length: 30 }), // a public mixtape sent on to a friend: the nickname of whoever made it (fromName is the sender)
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

// A voice message recorded on the start of the tape. Deleted 60 days after recording.
export const voices = pgTable('voices', {
  tapeId: varchar('tape_id', { length: 32 }).primaryKey().references(() => tapes.id, { onDelete: 'cascade' }),
  audio: bytea('audio').notNull(),
  type: varchar('type', { length: 16 }).notNull(), // audio/webm, audio/mp4 or audio/ogg
  secs: real('secs').notNull(), // from the recorder: WebM files often don't say their own length
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

// Feature wishes from the Wishes page. First name only, no email, no IP.
export const wishes = pgTable('wishes', {
  id: serial('id').primaryKey(),
  name: varchar('name', { length: 30 }).notNull().default(''),
  wish: varchar('wish', { length: 1000 }).notNull(),
  why: varchar('why', { length: 1000 }).notNull().default(''),
  device: varchar('device', { length: 8 }).notNull().default(''), // phone, computer, both
  at: timestamp('at', { withTimezone: true }).notNull().defaultNow(),
});
