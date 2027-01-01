// How a sender dresses a tape: the printed label, the handwriting, a drawing on the label and the paper of the song list.
// Drawn as SVG text so the site and the link picture show the same. Units: the cassette pictures' 1590 x 976.
import { BLACK, WHITE } from './cassette';

export const LABEL_DESIGNS = { classic: 'Classic', seventies: 'Seventies stripes', sunset: 'Eighties sunset', neon: 'Nineties neon', memphis: 'Confetti', office: 'Office blank', hifi: 'Hi-fi black', rainbow: 'Rainbow', punk: 'Punk', kraft: 'Brown paper' } as const;
/** Handwritings: size against the label's usual 73 units, average letter width (em), and how far the line sits below the middle of the text (em). */
export const HANDS = {
  round: { name: 'Round', font: 'Indie Flower', size: 1, w: 0.45, drop: 0.241 },
  quick: { name: 'Quick', font: 'Caveat', size: 1.25, w: 0.4, drop: 0.33 },
  scribble: { name: 'Scribble', font: 'Reenie Beanie', size: 1.4, w: 0.36, drop: 0.25 },
  bold: { name: 'Bold', font: 'Covered By Your Grace', size: 1.2, w: 0.42, drop: 0.298 },
  fancy: { name: 'Fancy', font: 'Homemade Apple', size: 0.72, w: 0.62, drop: 0.225 },
} as const;
/** Pens: line width on the drawing, how much they thicken the handwriting (em), how solid the ink is. */
export const PENS = { ballpoint: { name: 'Ballpoint', line: 5, bold: 0, solid: 0.85 }, gel: { name: 'Gel pen', line: 10, bold: 0.018, solid: 1 }, marker: { name: 'Marker', line: 20, bold: 0.045, solid: 0.94 } } as const;
export const INKS = { black: ['Black', '#1c1b19'], blue: ['Blue', '#1f3fae'], red: ['Red', '#c4201f'], green: ['Green', '#0f6b3f'], pink: ['Pink', '#d61c7a'] } as const;
export const PAPERS = { lined: ['Lined', '#fbf6e6'], grid: ['Squared', '#f4f8fb'], pink: ['Pink', '#fbdfe6'], kraft: ['Brown', '#d3ae80'], night: ['Black', '#1b1b1f'] } as const;

type Keys<T> = Extract<keyof T, string>;
export type LabelDesign = Keys<typeof LABEL_DESIGNS>; export type Hand = Keys<typeof HANDS>; export type Pen = Keys<typeof PENS>; export type Ink = Keys<typeof INKS>; export type Paper = Keys<typeof PAPERS>;
/** One line of a drawing: its ink, its pen, and its points as x, y, x, y… */
export type Stroke = { c: Ink; w: Pen; p: number[] };
export type Style = { design: LabelDesign; hand: Hand; pen: Pen; ink: Ink; title: boolean; paper: Paper; draw: Stroke[] };
export const PLAIN: Style = { design: 'classic', hand: 'round', pen: 'ballpoint', ink: 'black', title: true, paper: 'lined', draw: [] };
/** A drawing holds this many lines and, in all, this many numbers. */
export const DRAW_LINES = 80, DRAW_NUMBERS = 6000;

/** One-click looks: everything at once. Stickers sit clear of the window and the writing. */
type Preset = { name: string; hue: number; clear: number; style: Omit<Style, 'draw' | 'title'>; decor: { k: 's'; v: string; x: number; y: number; r: number; s: number }[] };
const s = (v: string, x: number, y: number, r = 0, size = 1) => ({ k: 's' as const, v, x, y, r, s: size });
export const LOOKS: Preset[] = [
  { name: 'Summer 1986', hue: 320, clear: 60, style: { design: 'sunset', hand: 'bold', pen: 'marker', ink: 'pink', paper: 'pink' }, decor: [s('palm', 12, 83, -8), s('sun', 88, 83, 8)] },
  { name: 'Road trip', hue: 28, clear: 35, style: { design: 'seventies', hand: 'round', pen: 'marker', ink: 'black', paper: 'kraft' }, decor: [s('sun', 13, 83, -6), s('note', 87, 83, 10)] },
  { name: 'Break-up', hue: 225, clear: 75, style: { design: 'office', hand: 'scribble', pen: 'ballpoint', ink: 'blue', paper: 'lined' }, decor: [s('love', 87, 83, 14, 0.9)] },
  { name: 'Punk demo', hue: BLACK, clear: 10, style: { design: 'punk', hand: 'bold', pen: 'marker', ink: 'red', paper: 'night' }, decor: [s('skull', 13, 83, -10), s('bolt', 88, 83, 14)] },
  { name: 'Late night', hue: BLACK, clear: 45, style: { design: 'hifi', hand: 'quick', pen: 'gel', ink: 'black', paper: 'night' }, decor: [] },
  { name: 'School disco', hue: 285, clear: 70, style: { design: 'neon', hand: 'quick', pen: 'marker', ink: 'pink', paper: 'grid' }, decor: [s('star', 12, 83, -12), s('smile', 88, 83, 10)] },
  { name: 'Love letter', hue: 350, clear: 55, style: { design: 'kraft', hand: 'fancy', pen: 'gel', ink: 'red', paper: 'pink' }, decor: [s('love', 13, 83, -12), s('flower', 87, 83, 8)] },
  { name: 'Happy kid', hue: WHITE, clear: 20, style: { design: 'rainbow', hand: 'round', pen: 'marker', ink: 'blue', paper: 'grid' }, decor: [s('rainbow', 13, 83, -6), s('flower', 87, 83, 10)] },
];

const SHEET = 'M138 98H1452L1499 152V660Q1499 688 1471 688H107L91 672V150Z';
const HOLE = 'M246 296H1340Q1412 302 1412 437Q1412 572 1340 578H246Q172 572 172 437Q172 302 246 296Z';
const box = (x: number, y: number, w: number, h: number, fill: string, more = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" ${more}/>`;
const line = (d: string, stroke: string, w: number, more = '') => `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${w}" ${more}/>`;
const many = (n: number, f: (i: number) => string) => Array.from({ length: n }, (_, i) => f(i)).join('');

/** Each design: what's printed on the sheet, the writing field's colour and the colour of its line. */
const ART: Record<Exclude<LabelDesign, 'classic'>, () => [print: string, field: string, rule: string]> = {
  seventies: () => [box(80, 90, 1430, 610, '#f3dfb8') + ['#6f2a12', '#c44d1c', '#e8922a', '#f4c552'].map((c, i) => line(`M80 ${676 - i * 24}H1340Q${1486 - i * 21} ${676 - i * 24} ${1486 - i * 21} 520V90`, c, 24)).join(''), '#fdf4dc', '#6f2a12'],
  sunset: () => [`<defs><linearGradient id="ls-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#28104f"/><stop offset=".55" stop-color="#c2257a"/><stop offset="1" stop-color="#ff9a3d"/></linearGradient></defs>` + box(80, 90, 1430, 610, 'url(#ls-sky)')
    + '<circle cx="795" cy="700" r="112" fill="#ffe066"/>' + many(3, (i) => box(670, 634 + i * 20, 250, 5 + i * 2, '#e4487a')) + many(12, (i) => line(`M${795 + (i < 6 ? -(130 + i * 60) : 130 + (i - 6) * 60)} 620L${795 + (i < 6 ? -(150 + i * 130) : 150 + (i - 6) * 130)} 700`, '#ffd1ec', 3)) + [624, 640, 664].map((y) => line(`M80 ${y}H668M922 ${y}H1510`, '#ffd1ec', 3)).join(''), '#fff0f7', '#c2257a'],
  neon: () => [box(80, 90, 1430, 610, '#17122b') + line('M80 660l45-50 45 50 45-50 45 50 45-50 45 50 45-50 45 50', '#28e6e0', 10, 'stroke-linejoin="round"') + line('M1030 606q26 60 52 0t52 0 52 0 52 0 52 0 52 0 52 0', '#ff3fa4', 10, 'stroke-linecap="round"')
    + '<path d="M560 670l44-72 44 72Z" fill="#d7ff3e"/><circle cx="735" cy="634" r="32" fill="#ff3fa4"/>' + line('M820 610h110M820 634h150M820 658h80', '#d7ff3e', 9, 'stroke-linecap="round"') + line('M110 200l36 40-36 40 36 40-36 40 36 40-36 40', '#ff3fa4', 8) + line('M1480 200l-36 40 36 40-36 40 36 40-36 40 36 40', '#28e6e0', 8), '#f6f2ff', '#17122b'],
  memphis: () => [box(80, 90, 1430, 610, '#bfe6df') + many(44, (i) => {
    const x = 105 + ((i * 397) % 1380), y = i % 3 ? 596 + ((i * 53) % 78) : 112 + ((i * 131) % 440), c = ['#ff6b5e', '#ffc83d', '#3d5afe', '#1c1b19', '#ff8fc7'][i % 5], r = (i * 47) % 180;
    return `<g transform="translate(${x} ${y}) rotate(${r}) scale(1.35)">${[`<circle r="11" fill="${c}"/>`, line('M-20 0q10-20 20 0t20 0', c, 7, 'stroke-linecap="round"'), `<path d="M-14 11L0-14 14 11Z" fill="${c}"/>`, box(-17, -5, 34, 10, c)][i % 4]}</g>`;
  }), '#fffdf6', '#1c1b19'],
  office: () => [box(80, 90, 1430, 610, '#f7f6f2') + box(80, 90, 1430, 22, '#2f5da8') + [610, 636, 662].map((y) => line(`M250 ${y}H1300`, '#a9c1e3', 3)).join('') + line('M225 588V690', '#e06666', 4) + [1340, 1400].map((x) => box(x, 612, 38, 38, 'none', 'stroke="#2f5da8" stroke-width="5"')).join('') + line('M1347 630l10 12 18-28', '#2f5da8', 6)
    + line('M128 664l28-62 28 62M138 644h36', '#2f5da8', 9, 'stroke-linejoin="round" stroke-linecap="round"'), '#ffffff', '#7f9cc9'],
  hifi: () => [box(80, 90, 1430, 610, '#151517') + [592, 602].map((y) => line(`M80 ${y}H1510`, '#c9a24b', 3)).join('') + many(24, (i) => box(1010 + i * 18, 670 - [12, 26, 38, 22, 46, 30, 52, 40][i % 8], 10, [12, 26, 38, 22, 46, 30, 52, 40][i % 8], i > 18 ? '#d4492f' : '#c9a24b')) + box(120, 626, 330, 8, '#c9a24b') + box(120, 646, 220, 8, '#8a7038') + line('M120 110H1470', '#c9a24b', 3), '#efe6cf', '#151517'],
  rainbow: () => [['#e8443a', '#f58a2c', '#f9cf3a', '#4fb35b', '#3b83d6', '#7d4fb8'].map((c, i) => box(80, 90 + i * 100, 1430, 101, c)).join('') + ['#e8443a', '#f58a2c', '#f9cf3a', '#4fb35b', '#3b83d6', '#7d4fb8'].map((c, i) => box(80, 578 + i * 19, 1430, 20, c)).join(''), '#ffffff', '#7d4fb8'],
  punk: () => [box(80, 90, 1430, 610, '#141414') + `<path d="M80 612l60-16 50 14 70-20 60 22 80-18 50 12 90-20 40 18 80-12 70 16 60-18 90 20 50-14 80 12 60-20 70 22 60-14 80 16 50-18 90 14 100-16V700H80Z" fill="#f1eee6"/>` + many(14, (i) => box(90 + i * 44, i % 2 ? 634 : 660, 44, 26, '#141414')) + `<path d="M1010 640l430-26 6 44-430 26Z" fill="#d11f26"/>` + line('M100 180l40 330M118 170l28 200M1452 190l30 320', '#f1eee6', 4), '#f1eee6', '#141414'],
  kraft: () => [box(80, 90, 1430, 610, '#c39a68') + many(60, (i) => line(`M${95 + ((i * 251) % 1390)} ${105 + ((i * 97) % 575)}l${10 + (i % 5) * 5} ${(i % 7) - 3}`, i % 2 ? '#a57d4d' : '#dcb88a', 3)) + line('M112 172L146 116H1444L1480 164V668H112Z', '#6e4726', 5, 'stroke-dasharray="20 13"'), '#f2e2c6', '#6e4726'],
};

/** The strip to write on: one line or, for a mixtape, a taller one with room for its maker under the line. */
const strip = (field: string, rule: string, two: boolean) => box(184, 127, 1223, two ? 157 : 142, field, 'rx="26"') + line(two ? 'M225 204H1352' : 'M225 236H1352', rule, 5);
/** The same strip over the classic label, which is a picture. */
export const CLASSIC_STRIP = strip('#f4f2f8', '#4a4650', true);
/** A printed label as SVG (inside a 1590 x 976 picture). Classic is a picture of its own: nothing here. */
export function labelArt(id: string, two = false): string {
  if (!Object.hasOwn(ART, id)) return '';
  const [print, field, rule] = ART[id as keyof typeof ART]();
  return `<clipPath id="ls-cut"><path clip-rule="evenodd" d="${SHEET}${HOLE}"/></clipPath><g clip-path="url(#ls-cut)">${print}${strip(field, rule, two)}</g>`
    + line(HOLE, '#2b292e', 13) + line(HOLE, '#c9c6cc', 2.5, 'opacity=".75"') + line(SHEET, '#000', 3, 'opacity=".35"');
}

/** The sender's drawing: only on the sheet, never over the window. */
export function drawing(strokes: Stroke[]): string {
  if (!strokes.length) return '';
  return `<clipPath id="ls-ink"><path clip-rule="evenodd" d="${SHEET}${HOLE}"/></clipPath><g clip-path="url(#ls-ink)" fill="none" stroke-linecap="round" stroke-linejoin="round">${strokes.map((k) => {
    const p = k.p.map(Number), pen = PENS[k.w] ?? PENS.gel;
    let d = `M${p[0]} ${p[1]}`;
    if (p.length < 4) d += 'h.1'; // a dot
    else { for (let i = 2; i < p.length - 2; i += 2) d += `Q${p[i]} ${p[i + 1]} ${(p[i] + p[i + 2]) / 2} ${(p[i + 1] + p[i + 3]) / 2}`; d += `L${p[p.length - 2]} ${p[p.length - 1]}`; }
    return `<path d="${d}" stroke="${(INKS[k.c] ?? INKS.black)[1]}" stroke-width="${pen.line}" opacity="${pen.solid}"/>`;
  }).join('')}</g>`;
}

/** The title's size on the label: smaller when it's long, so it always fits between the ends of the line. */
export const titleSize = (text: string, hand: Hand) => Math.min(73 * HANDS[hand].size, 1150 / Math.max(1, text.length * HANDS[hand].w));
/** What's written on the label, and where: the title on its line or, on a mixtape, the title with its maker under it. */
export function labelLines(title: string, hand: Hand, by?: string): { text: string; y: number; size: number }[] {
  if (!by) return [{ text: title, y: 226, size: titleSize(title, hand) }];
  const maker = `compiled by ${by}`;
  return [{ text: title, y: 194, size: Math.min(64 * HANDS[hand].size, titleSize(title, hand)) }, { text: maker, y: 257, size: Math.min(50 * HANDS[hand].size, titleSize(maker, hand)) }];
}
/** The ink on a dark ground or bare plastic: black turns white, the others stay. */
export const inkOn = (ink: Ink, dark: boolean) => (dark && ink === 'black' ? '#f7f4ec' : INKS[ink][1]);
