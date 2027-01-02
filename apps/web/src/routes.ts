// Every page from docs/prd.md. Pages are placeholders until their part is built.
export type Page = { name: string; title: string; tapeId?: string };

const pages: Record<string, string> = {
  '/': 'Home',
  '/songs': 'Send one song',
  '/tapes': 'Your tapes',
  '/login': 'Log in',
  '/signup': 'Create your account',
  '/news': 'News by email',
  '/account': 'Your account',
  '/admin': 'Admin',
  '/privacy': 'Privacy policy',
  '/terms': 'Terms',
  '/imprint': 'Imprint (Impressum)',
  '/artists': 'Free video for your song',
  '/wishes': 'Wishes',
  '/how-it-works': 'How it works',
};

export function route(path: string): Page {
  const tape = path.match(/^\/t\/([A-Za-z0-9_-]{1,32})\/?$/);
  if (tape) return { name: 'tape', title: 'A tape for you', tapeId: tape[1] };
  if (/^\/artist\/\w{1,32}\/?$/.test(path)) return { name: '/', title: 'Artist' };
  const p = path.length > 1 ? path.replace(/\/$/, '') : path;
  return p in pages ? { name: p, title: pages[p] } : { name: 'notfound', title: 'Nothing here' };
}
