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

// Audius's own genre and mood lists (spoken-word and podcast genres left out: this is music; mood "Other" left out).
export const GENRES = ['Electronic','Rock','Metal','Alternative','Hip-Hop/Rap','Experimental','Punk','Folk','Pop','Ambient','Soundtrack','World','Jazz','Acoustic','Funk','R&B/Soul','Devotional','Classical','Reggae','Country','Blues','Latin','Lo-Fi','Hyperpop','Dancehall','Techno','Trap','House','Tech House','Deep House','Disco','Electro','Jungle','Progressive House','Hardstyle','Glitch Hop','Trance','Future Bass','Future House','Tropical House','Downtempo','Drum & Bass','Dubstep','Jersey Club','Vaporwave','Moombahton'] as const;
export const MOODS = ['Aggressive','Brooding','Cool','Defiant','Easygoing','Empowering','Energizing','Excited','Fiery','Gritty','Melancholy','Peaceful','Romantic','Rowdy','Sentimental','Serious','Sophisticated','Stirring','Tender','Upbeat','Yearning','Sensual'] as const;
