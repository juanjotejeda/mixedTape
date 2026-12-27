// Phones: how each case in the stack looks from the side. Like a real pile of tapes from years of buying and recording:
// seven designs, each with its own type, in twelve colour sets.
/** a: the card. b and c: its stripes. ink: type on a. on: type on b. h: the hue the cassette inside takes. */
export type Colours = { a: string; b: string; c: string; ink: string; on: string; h: number };
export const COLOURS: Colours[] = [
  { a: '#1f2f6b', b: '#f2762e', c: '#f6d9a0', ink: '#fdf0d5', on: '#1a1420', h: 225 }, // navy
  { a: '#e9aa24', b: '#7a2318', c: '#d9481c', ink: '#2b1409', on: '#fde9c0', h: 38 }, // mustard
  { a: '#0e6460', b: '#ff8a66', c: '#ffd98a', ink: '#fff3d9', on: '#23120c', h: 178 }, // teal
  { a: '#b3221c', b: '#f6d9a0', c: '#1c1b19', ink: '#fff0d8', on: '#2b1409', h: 2 }, // red
  { a: '#1a191d', b: '#ff5c9a', c: '#38c6ef', ink: '#f7f1e3', on: '#1a191d', h: 335 }, // black
  { a: '#f3a9ba', b: '#8a1a3e', c: '#ffd766', ink: '#4a0a20', on: '#ffe3ea', h: 345 }, // pink
  { a: '#1d4d36', b: '#e3b548', c: '#d9542c', ink: '#f8ecd0', on: '#1c1b19', h: 150 }, // forest
  { a: '#4d2585', b: '#ff9ac9', c: '#ffd23f', ink: '#fff0fa', on: '#2a0f45', h: 265 }, // purple
  { a: '#8fcbdd', b: '#17315f', c: '#f2762e', ink: '#10254a', on: '#e6f5fa', h: 195 }, // sky
  { a: '#d0a871', b: '#3a2314', c: '#b3221c', ink: '#2b190c', on: '#f6e3c4', h: 30 }, // kraft
  { a: '#a3401a', b: '#f5c35c', c: '#2b5f6b', ink: '#fff0dc', on: '#2b1409', h: 15 }, // rust
  { a: '#a9d6b4', b: '#1f5a46', c: '#f0653d', ink: '#123a2d', on: '#e3f5e6', h: 140 }, // mint
];
/** Christmas songs: red, green and gold only. */
export const XMAS: Colours[] = [
  { a: '#8e1a22', b: '#e3b548', c: '#1f5a3a', ink: '#fff0d8', on: '#2b1409', h: 356 },
  { a: '#17532a', b: '#f6d9a0', c: '#b3221c', ink: '#f8ecd0', on: '#2b1409', h: 137 },
  { a: '#d9a93a', b: '#8e1a22', c: '#17532a', ink: '#2b1409', on: '#fff0d8', h: 43 },
];
/** The designs (pile.css .d-…), each with its type as canvas and CSS write it, and the biggest size its title takes. */
export const DESIGNS = [
  { name: 'stripes', font: '400 1px Righteous', max: 21 },
  { name: 'written', font: "400 1px 'Indie Flower'", max: 25 },
  { name: 'band', font: '400 1px Anton', max: 19 },
  { name: 'script', font: '400 1px Shrikhand', max: 21 },
  { name: 'typed', font: "700 1px 'Courier Prime'", max: 18 },
  { name: 'neon', font: '400 1px Audiowide', max: 17 },
  { name: 'sun', font: "400 1px 'Abril Fatface'", max: 21 },
] as const;

/** Track number n's look. 7 designs, 12 colour sets: the pair comes back after 84 tapes, and neighbours share neither. */
export const spineLook = (n: number, xmas = false) => ({
  design: DESIGNS[n % DESIGNS.length],
  colours: xmas ? XMAS[n % XMAS.length] : COLOURS[(n * 5) % COLOURS.length],
  dark: n % 5 === 2, // smoked plastic
  shift: [0, 3, -2, 2, -3][n % 5], // nobody stacks them perfectly
});

/** The front of tape n's case: its spine's main colour (a handwritten spine is cream, so its coloured end), and the title in its type, sized so its longest word fits the card (138px). */
export const caseLook = (n: number, title: string) => {
  const { design, colours: c } = spineLook(n), tab = design.name === 'written';
  const word = Math.max(...title.split(/[ -]/).map((w) => w.length + (w.match(/\p{Lu}/gu)?.length ?? 0) * 0.25)); // capitals are wider
  const size = Math.max(10, Math.min(design.max * (title.length > 22 ? 0.72 : 1), 190 / word));
  return { card: tab ? c.b : c.a, ink: tab ? c.on : c.ink, h: c.h, font: design.font.replace('1px', `${Math.round(size * 10) / 10}px/1.12`) + ', Inter, sans-serif' };
};

/** What to load a font for. Every alphabet's file claims the space, so asking for one (or for nothing, which means a space) fetches them all. */
export const lettersOf = (s: string) => s.replace(/\s+/g, '') || 'A';
