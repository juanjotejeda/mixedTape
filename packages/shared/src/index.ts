import { z } from 'zod';
import { LABELS, WHITE, type LabelId } from './cassette';
import { NOTE_MAX, STICKERS } from './limits';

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
  fromName: firstName,
  toName: firstName,
  fromEmail: z.email().max(254).optional(),
  toEmail: z.email().max(254).optional(),
  ageConfirmed: z.literal(true, { error: 'You must be 16 or older' }),
  replyTo: z.string().max(32).optional(),
});
export type NewTape = z.infer<typeof newTape>;

export * from './limits';
export * from './audius';
export * from './site';
export * from './cassette';
