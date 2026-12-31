// Kept apart from the zod checks in index.ts: the browser needs these, not zod.
/** Drawn stickers offered on the cassette (apps/web/src/stickers/<id>.svg). */
export const STICKERS = ['star', 'love', 'fire', 'bolt', 'note', 'smile', 'tape', 'palm', 'skull', 'sun', 'rainbow', 'peace', 'flower', 'phones', 'vinyl'] as const;
export const STICKER_NAMES: Record<(typeof STICKERS)[number], string> = {
  star: 'Star', love: 'Heart', fire: 'Fire', bolt: 'Lightning', note: 'Music note', smile: 'Smiley', tape: 'Cassette', palm: 'Palm tree',
  skull: 'Skull', sun: 'Sun', rainbow: 'Rainbow', peace: 'Peace', flower: 'Flower', phones: 'Headphones', vinyl: 'Record',
};

/** A note fits the receiver's sticky note at a readable size. (Older tapes keep longer notes: the column holds 2000.) */
export const NOTE_MAX = 300;

/** A mixtape holds up to 120 minutes, like a C120. */
export const MIX_SECS = 120 * 60;
export const MIX_SONGS = 120;
export const MIX_VOICES = 120; // voice messages, a minute each: they count in the 120 minutes
