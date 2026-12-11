import { z } from 'zod';

// Palettes from the prototype (docs/prd.md, I-0).
export const SLEEVES = ['kraft', 'chalk', 'ink', 'rose', 'sky', 'moss'] as const;
export const SHELLS = ['smoke', 'clear', 'black', 'cherry', 'ocean', 'lime'] as const;

/** One word, no spaces: first names only. */
export const firstName = z
  .string()
  .trim()
  .min(1, 'Required')
  .max(30)
  .regex(/^\S+$/, 'First name only, no last name');

/** What the browser sends to make a tape. Emails are optional (PRD I-2). */
export const newTape = z.object({
  trackId: z.string().min(1).max(64),
  sleeve: z.enum(SLEEVES),
  shell: z.enum(SHELLS),
  words: z.string().trim().max(40).default(''),
  note: z.string().trim().max(500).default(''),
  fromName: firstName,
  toName: firstName,
  fromEmail: z.email().max(254).optional(),
  toEmail: z.email().max(254).optional(),
  ageConfirmed: z.literal(true, { error: 'You must be 16 or older' }),
  replyTo: z.string().max(32).optional(),
});
export type NewTape = z.infer<typeof newTape>;

/** Our Audius API key: our own rate limit. Public by design (it ships in browser code); there is no secret. */
export const AUDIUS_KEY = '24b13eea092f6197de97e5864f6abb228164a740';

export * from './cassette';
