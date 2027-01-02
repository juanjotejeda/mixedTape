// Tables from docs/prd.md T-1. Store nothing more than this.
import type { DraftData, Style } from '@mixedtape/shared';
import { boolean, customType, index, integer, jsonb, pgEnum, pgTable, primaryKey, real, serial, text, timestamp, varchar } from 'drizzle-orm/pg-core';

const bytea = customType<{ data: Buffer; driverData: Buffer | Uint8Array }>({ dataType: () => 'bytea', fromDriver: (v) => Buffer.from(v) });

export const tapeStatus = pgEnum('tape_status', ['finished', 'disabled']);
export const eventType = pgEnum('event_type', ['delivered', 'opened', 'played', 'replied']);

// Email and nickname, nothing else. Deleting an account takes its log-ins, unfinished mixtapes and tapes with it.
export const accounts = pgTable('accounts', {
  id: varchar('id', { length: 32 }).primaryKey(),
  email: varchar('email', { length: 254 }).notNull().unique(), // lower case
  nickname: varchar('nickname', { length: 30 }).notNull(),
  tellPlayed: boolean('tell_played').notNull().default(true), // one email when a tape is played for the first time
  newsAt: timestamp('news_at', { withTimezone: true }), // when they said yes to news by email; null: no news
  newsText: varchar('news_text', { length: 200 }), // the words they said yes to
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

// People without an account who want news, from the footer. Nobody gets news before they confirm from the email; not confirmed within a week: deleted.
export const newsPeople = pgTable('news_people', {
  email: varchar('email', { length: 254 }).primaryKey(), // lower case
  tokenHash: varchar('token_hash', { length: 64 }).notNull().unique(), // the emailed link: says yes, and later no
  askedAt: timestamp('asked_at', { withTimezone: true }).notNull().defaultNow(),
  newsAt: timestamp('news_at', { withTimezone: true }), // when they confirmed; null: not yet
  newsText: varchar('news_text', { length: 200 }).notNull(),
});

// Links sent by email to log in: once, within half an hour. Only the hash is stored; deleted after a day.
export const loginLinks = pgTable('login_links', {
  tokenHash: varchar('token_hash', { length: 64 }).primaryKey(),
  email: varchar('email', { length: 254 }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  usedAt: timestamp('used_at', { withTimezone: true }),
});

export const sessions = pgTable('sessions', {
  tokenHash: varchar('token_hash', { length: 64 }).primaryKey(), // sha-256 of the cookie
  accountId: varchar('account_id', { length: 32 }).notNull().references(() => accounts.id, { onDelete: 'cascade' }),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
});

// Mixtapes not sent yet. Once there's a link they're a tape: its look and title can still change, its songs and messages can't.
export const drafts = pgTable('drafts', {
  id: varchar('id', { length: 32 }).notNull(), // made up by the browser, so unique per account only
  accountId: varchar('account_id', { length: 32 }).notNull().references(() => accounts.id, { onDelete: 'cascade' }),
  data: jsonb('data').$type<DraftData>().notNull(),
  at: timestamp('at', { withTimezone: true }).notNull(), // when it was last changed
}, (t) => [primaryKey({ columns: [t.accountId, t.id] })]);

export const tapes = pgTable('tapes', {
  id: varchar('id', { length: 32 }).primaryKey(), // random, unguessable public id
  status: tapeStatus('status').notNull().default('finished'),
  trackId: varchar('track_id', { length: 64 }).notNull(), // Audius id only: no title or artwork
  tracks: jsonb('tracks').$type<string[]>().notNull().default([]), // a mixtape's songs in order (trackId is the first); empty: a one-song tape
  isPublic: boolean('is_public').notNull().default(false), // a mixtape anyone can find on the home page
  keyHash: varchar('key_hash', { length: 64 }), // sha-256 of the key kept in the maker's browser: lets them take it off the home page or delete it
  accountId: varchar('account_id', { length: 32 }).references(() => accounts.id, { onDelete: 'cascade' }), // null: made without an account
  pick: integer('pick'), // its place in Today's mixes, chosen in the admin; null: not chosen
  why: varchar('why', { length: 140 }), // our line on why we recommend it, written in the admin; null: not recommended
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
  forArtist: boolean('for_artist').notNull().default(false), // made in the admin for the artist of its song: the page writes their name on the label, live from Audius
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  confirmedAt: timestamp('confirmed_at', { withTimezone: true }),
  firstPlayedAt: timestamp('first_played_at', { withTimezone: true }),
}, (t) => [index('tapes_account_id_idx').on(t.accountId)]);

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

// A voice message on a tape, up to a minute. Kept until its sender deletes it. A mixtape can have many, between its songs; while it's being
// made they belong to its maker's account, and join the tape when it gets its link.
export const voices = pgTable('voices', {
  id: varchar('id', { length: 32 }).primaryKey(),
  tapeId: varchar('tape_id', { length: 32 }).references(() => tapes.id, { onDelete: 'cascade' }), // null: on a mixtape that isn't sent yet
  accountId: varchar('account_id', { length: 32 }).references(() => accounts.id, { onDelete: 'cascade' }),
  after: integer('after').notNull().default(0), // how many songs come before it
  seq: integer('seq').notNull().default(0), // its place among messages between the same two songs
  audio: bytea('audio').notNull(),
  type: varchar('type', { length: 16 }).notNull(), // audio/webm, audio/mp4 or audio/ogg
  secs: real('secs').notNull(), // from the recorder: WebM files often don't say their own length
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  keep: boolean('keep').notNull().default(false), // false: recorded when we promised to delete it after 60 days, so we do
}, (t) => [index('voices_tape_id_idx').on(t.tapeId), index('voices_account_id_idx').on(t.accountId)]);

// Songs on tapes that Audius can't play anymore, found by the weekly check (songcheck.ts). Ids only.
export const goneSongs = pgTable('gone_songs', {
  trackId: varchar('track_id', { length: 64 }).primaryKey(),
  since: timestamp('since', { withTimezone: true }).notNull().defaultNow(),
});

// Songs played, 30-second listens, likes: a number per day and per id, for the admin. No person, no IP, no time of day.
export const tallies = pgTable('tallies', {
  day: varchar('day', { length: 10 }).notNull(), // 2026-12-31
  what: varchar('what', { length: 8 }).notNull(), // song, preview, like, artist
  id: varchar('id', { length: 32 }).notNull(), // the Audius id of the song or artist; for a preview our tape's
  n: integer('n').notNull(), // a like taken back counts one less
}, (t) => [primaryKey({ columns: [t.what, t.day, t.id] })]);

// Feature wishes from the Wishes page. First name only, no email, no IP.
export const wishes = pgTable('wishes', {
  id: serial('id').primaryKey(),
  name: varchar('name', { length: 30 }).notNull().default(''),
  wish: varchar('wish', { length: 1000 }).notNull(),
  why: varchar('why', { length: 1000 }).notNull().default(''),
  device: varchar('device', { length: 8 }).notNull().default(''), // phone, computer, both
  at: timestamp('at', { withTimezone: true }).notNull().defaultNow(),
});

// Songs we'd like to promote (promo.ts). Ids and our own words only: no title, artist name or license text from Audius.
export const promoSongs = pgTable('promo_songs', {
  trackId: varchar('track_id', { length: 64 }).primaryKey(),
  why: varchar('why', { length: 300 }).notNull().default(''), // our reason, also the note on the tape
  free: boolean('free').notNull().default(false), // free to use (CC BY) when we looked, on checkedAt; else ask first
  checkedAt: timestamp('checked_at', { withTimezone: true }).defaultNow(),
  state: varchar('state', { length: 8 }).$type<'picked' | 'sent' | 'yes' | 'no' | 'gone'>().notNull().default('picked'), // gone: everything but the id is deleted, so it isn't suggested again
  tapeId: varchar('tape_id', { length: 32 }).references(() => tapes.id, { onDelete: 'set null' }),
  sentAt: timestamp('sent_at', { withTimezone: true }),
  startAt: integer('start_at').notNull().default(0), // the second of the song file where the video's music starts
  clipAt: timestamp('clip_at', { withTimezone: true }), // when its videos were made; they stay on our own device
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});
// What the artist answered. The song file itself never comes here, only whether we have it.
export const promoPermissions = pgTable('promo_permissions', {
  trackId: varchar('track_id', { length: 64 }).primaryKey().references(() => promoSongs.trackId, { onDelete: 'cascade' }),
  reply: varchar('reply', { length: 4000 }).notNull().default(''),
  channel: varchar('channel', { length: 40 }).notNull().default(''),
  day: varchar('day', { length: 10 }).notNull().default(''), // 2027-01-08
  owns: boolean('owns').notNull().default(false), // they own the song and the recording
  nobodyElse: boolean('nobody_else').notNull().default(false), // no co-writer, label or GEMA has to agree
  claim: boolean('claim').notNull().default(false), // they release a YouTube claim on the video
  file: boolean('file').notNull().default(false),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

// Videos artists offer for our channels (clips.ts). The names are what the artist typed; from Audius only ids. Never the song file.
export const clips = pgTable('clips', {
  id: varchar('id', { length: 32 }).primaryKey(), // secret: who has it can finish the offer or take it back
  trackId: varchar('track_id', { length: 64 }).notNull(),
  artistId: varchar('artist_id', { length: 32 }).notNull(), // whose song it is on Audius
  code: varchar('code', { length: 16 }).notNull(), // they put it in their Audius profile to show it's theirs
  state: varchar('state', { length: 10 }).$type<'code' | 'proven' | 'waiting' | 'approved' | 'skipped' | 'back'>().notNull().default('code'), // back: they took their yes back
  email: varchar('email', { length: 254 }).notNull(),
  artist: varchar('artist', { length: 80 }).notNull(),
  title: varchar('title', { length: 120 }).notNull(),
  city: varchar('city', { length: 60 }).notNull().default(''),
  agreed: varchar('agreed', { length: 1000 }).notNull(), // the words they said yes to
  video: bytea('video'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  changedAt: timestamp('changed_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index('clips_track_id_idx').on(t.trackId)]);

// On or off, set in the admin.
export const switches = pgTable('switches', { name: varchar('name', { length: 20 }).primaryKey(), on: boolean('on').notNull().default(false) });

// Messages from the contact form on the imprint. Gone after six months at the latest (tapes.ts).
export const messages = pgTable('messages', {
  id: serial('id').primaryKey(),
  name: varchar('name', { length: 60 }).notNull().default(''),
  email: varchar('email', { length: 254 }).notNull(),
  text: varchar('text', { length: 4000 }).notNull(),
  at: timestamp('at', { withTimezone: true }).notNull().defaultNow(),
  handled: boolean('handled').notNull().default(false),
});
