// A mixtape's songs and voice messages, in the order they play. A message knows how many songs come before it (`after`);
// messages between the same two songs play in the order of the list.
export type Msg = { id: string; secs: number; after: number; n?: number }; // n: the number in its name, "Voice message 2"
export type Item = { id: string; msg?: Msg };

export function inOrder(songs: string[], msgs: Msg[] = []): Item[] {
  const at = (n: number) => msgs.filter((m) => Math.min(Math.max(0, m.after), songs.length) === n).map((msg) => ({ id: `v:${msg.id}`, msg }));
  return [...songs.flatMap((id, i) => [...at(i), { id }]), ...at(songs.length)];
}
export function takeApart(items: Item[]): { songs: string[]; voices: Msg[] } {
  const songs: string[] = [], voices: Msg[] = [];
  for (const { id, msg } of items) if (msg) voices.push({ ...msg, after: songs.length }); else songs.push(id);
  return { songs, voices };
}
/** The messages after a change to the songs only: each stays behind the songs it was behind, as far as they're still there. */
export const keepPlace = (was: string[], now: string[], msgs: Msg[]): Msg[] => { const left = new Set(now); return msgs.map((m) => ({ ...m, after: was.slice(0, m.after).filter((id) => left.has(id)).length })); };
export const talk = (msgs: Msg[] = []) => msgs.reduce((s, m) => s + m.secs, 0);
