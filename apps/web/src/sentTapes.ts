// The tapes made in this browser, so their sender can find the links again and see if they were played.
// Kept in this browser only: the tape's id, the names, the day, and a mixtape's title and key. No song details (Audius terms).
export type Sent = { id: string; to: string; from: string; at: number; title?: string; key?: string }; // title and key: a mixtape, and what lets its maker hide or delete it
const KEY = 'mt-tapes', MAX = 50;

export function sentTapes(): Sent[] {
  try {
    const l: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(l) ? l.filter((t): t is Sent => typeof t?.id === 'string' && typeof t.to === 'string') : [];
  } catch { return []; } // blocked or damaged: no list
}
const save = (l: Sent[]) => { try { if (l.length) localStorage.setItem(KEY, JSON.stringify(l)); else localStorage.removeItem(KEY); } catch { /* blocked: nothing is kept */ } return l; };
export const rememberTape = (t: Sent) => save([t, ...sentTapes().filter((o) => o.id !== t.id)].slice(0, MAX));
export const forgetTape = (id?: string) => save(id ? sentTapes().filter((o) => o.id !== id) : []);
