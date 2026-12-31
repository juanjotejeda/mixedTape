import { z } from 'zod';
import { LABELS, WHITE, type LabelId } from './cassette';
import { DRAW_LINES, DRAW_NUMBERS, HANDS, INKS, LABEL_DESIGNS, PAPERS, PENS } from './look';
import { MIX_SONGS, MIX_VOICES, NOTE_MAX, STICKERS } from './limits';

// Palettes from the prototype (docs/prd.md, I-0).
export const SLEEVES = ['kraft', 'chalk', 'ink', 'rose', 'sky', 'moss'] as const;
export const SHELLS = ['cover', 'smoke', 'clear', 'black', 'cherry', 'ocean', 'lime'] as const; // cover: colours read from the song's cover, as in the pile

/** One word, no spaces: first names only. */
export const firstName = z
  .string()
  .trim()
  .min(1, 'Required')
  .max(30)
  .regex(/^\S+$/, 'First name only, no last name');

/** One sticker (k 's') or a few typed words (k 't') on the cassette. x/y: % of the cassette, r: degrees, s: size. */
export const decorItem = z.object({
  k: z.enum(['s', 't']),
  v: z.string().trim().min(1).max(30),
  x: z.number().min(0).max(100),
  y: z.number().min(0).max(100),
  r: z.number().min(-180).max(180),
  s: z.number().min(0.5).max(3),
}).refine((d) => d.k === 't' || (STICKERS as readonly string[]).includes(d.v), 'Unknown sticker');
export type DecorItem = z.infer<typeof decorItem>;

const oneOf = <T extends object>(o: T) => z.enum(Object.keys(o) as [Extract<keyof T, string>, ...Extract<keyof T, string>[]]);
/** The printed label, the handwriting, the drawing and the song list's paper (look.ts). */
export const styleShape = z.object({
  design: oneOf(LABEL_DESIGNS), hand: oneOf(HANDS), pen: oneOf(PENS), ink: oneOf(INKS), title: z.boolean(), paper: oneOf(PAPERS),
  draw: z.array(z.object({ c: oneOf(INKS), w: oneOf(PENS), p: z.array(z.number().int().min(0).max(1590)).min(2).max(1200).refine((p) => p.length % 2 === 0) })).max(DRAW_LINES)
    .refine((l) => l.reduce((n, k) => n + k.p.length, 0) <= DRAW_NUMBERS, 'That’s too much drawing for one label'),
});

/** What the browser sends to make a tape. Emails are optional (PRD I-2). */
export const newTape = z.object({
  trackId: z.string().min(1).max(64),
  sleeve: z.enum(SLEEVES),
  shell: z.enum(SHELLS),
  words: z.string().trim().max(40).default(''),
  note: z.string().trim().max(NOTE_MAX).default(''),
  decor: z.array(decorItem).max(24).default([]),
  label: z.enum(Object.keys(LABELS) as [LabelId, ...LabelId[]]).default('cream'),
  hue: z.number().int().min(0).max(WHITE).optional(), // the body colour the sender chose: a hue, BLACK or WHITE (none: the cover's)
  clear: z.number().int().min(0).max(100).optional(), // how see-through its plastic is (none: CLEAR)
  sticker: z.boolean().default(true), // the printed label; without it the name is written on the plastic
  style: styleShape.optional(), // none: the classic label in the usual handwriting
  fromName: firstName,
  toName: firstName,
  fromEmail: z.email().max(254).optional(),
  toEmail: z.email().max(254).optional(),
  ageConfirmed: z.literal(true, { error: 'You must be 16 or older' }),
  replyTo: z.string().max(32).optional(),
});
export type NewTape = z.infer<typeof newTape>;

/** A tape of songs, signed with a nickname, its maker's own voice messages between them. A friend's name, a note and messages are for one person:
 *  they stay with the tape, but nobody sees or hears them while it's public.
 *  ponytail: the 120 minutes are kept by the page; here only a cap on the number of songs, as the server doesn't ask Audius for their lengths. */
export const newMixtape = newTape.pick({ sleeve: true, shell: true, note: true, decor: true, label: true, hue: true, clear: true, sticker: true, style: true }).extend({
  tracks: z.array(z.string().regex(/^[A-Za-z0-9]{1,64}$/)).min(1, 'A mixtape needs at least one song').max(MIX_SONGS)
    .refine((l) => new Set(l).size === l.length, 'A song can be on the tape only once'),
  words: z.string().trim().min(1, 'Give your mixtape a title').max(40),
  fromName: z.string().trim().min(1, 'Add your nickname').max(30),
  toName: z.union([z.literal(''), firstName]).default(''),
  public: z.boolean().default(false),
  voices: z.array(z.object({ id: z.string().regex(/^[\w-]{1,32}$/), after: z.number().int().min(0).max(MIX_SONGS) })).max(MIX_VOICES).default([]), // recorded and stored before (POST /api/me/voices)
});
/** What its maker can change on a tape that's already out: how it looks and its title. */
export const newLook = newMixtape.pick({ words: true, decor: true, label: true, hue: true, clear: true, sticker: true, style: true });

/** A mixtape that isn't sent yet: everything can still change. No song details, only Audius ids. */
export const draftShape = z.object({
  songs: z.array(newMixtape.shape.tracks.element).max(MIX_SONGS),
  title: z.string().max(30), nick: z.string().max(30),
  toName: z.string().max(30).optional(), note: z.string().max(NOTE_MAX).optional(), open: z.boolean().optional(),
  mood: z.string().max(40).optional(), // "Sad: stay with it"
  voices: z.array(z.object({ id: z.string().max(32), secs: z.number().min(0).max(61), after: z.number().int().min(0).max(MIX_SONGS), n: z.number().int().max(9999).optional() })).max(MIX_VOICES).optional(),
  look: z.object({ hue: z.number().int().min(0).max(WHITE).nullable(), clear: z.number().int().min(0).max(100), sticker: z.boolean(), style: styleShape.nullable(), decor: z.array(decorItem).max(24) }).optional(),
});
export type DraftData = z.infer<typeof draftShape>;
export const nickname = newMixtape.shape.fromName;

/** A public mixtape sent on to one friend: who it's from and for. Its songs and look are copied from the original, never taken from the request. */
export const sendOn = newTape.pick({ note: true, ageConfirmed: true, toName: true }).extend({ fromName: newMixtape.shape.fromName });

export * from './limits';
export * from './audius';
export * from './site';
export * from './cassette';
export * from './look';
export * from './order';
