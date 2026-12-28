// The cassette and case drawings (References/cassette.svg, References/case.svg), shared by the
// site and the link preview picture so both always match.

/** Tape colour sets by SHELLS id: [name, body, edge, band, foot, window, hub]. Ids never change
 *  (saved tapes store them); 'clear' is shown as Grape. */
export const SHELL_SETS = {
  grey: ['Grey', '#9a9a9a', '#777777', '#c4c4c4', '#aaaaaa', '#e2e2e2', '#333333'], // until (or unless) the cover's colours are read
  smoke: ['Smoke', '#8e9099', '#6c6e77', '#e0a526', '#a6a8b0', '#dcdee3', '#2d2f36'],
  clear: ['Grape', '#b07bb5', '#89608d', '#c2185b', '#be93c2', '#e5c8ea', '#4a1d5a'],
  black: ['Black', '#2c2c31', '#18181b', '#e4572e', '#3c3c42', '#5a5a61', '#0e0e10'],
  cherry: ['Cherry', '#d64550', '#a8303a', '#f4c430', '#e06a73', '#f6c9cc', '#5a1217'],
  ocean: ['Ocean', '#3f7fc9', '#2c5f9a', '#ff8c42', '#6a9ed8', '#cfe1f5', '#15325a'],
  lime: ['Lime', '#9cc43a', '#77982a', '#6a2c8c', '#b4d461', '#e6f2c4', '#2f4210'],
} as const;
export type ShellId = keyof typeof SHELL_SETS;
/** [body, edge, band, foot, window, hub] as CSS colours, e.g. picked from a cover. */
export type ShellColors = readonly [string, string, string, string, string, string];
export const shellSet = (id: string) => SHELL_SETS[(id in SHELL_SETS ? id : 'grey') as ShellId];

/** Label colours people can pick for the cassette: id -> [name, colour]. Light, so the handwriting stays readable. */
export const LABELS = {
  cream: ['Cream', '#faedcd'], white: ['White', '#ffffff'], lemon: ['Lemon', '#fff1a8'], peach: ['Peach', '#ffd3b0'],
  pink: ['Pink', '#ffc8dd'], lilac: ['Lilac', '#e0cdf5'], sky: ['Sky', '#c9e4ff'], mint: ['Mint', '#c8f0d8'],
} as const;
export type LabelId = keyof typeof LABELS;
export const labelColour = (id?: string) => LABELS[(id && id in LABELS ? id : 'cream') as LabelId][1];

export const CASSETTE_VIEWBOX = '0 0 405.79 250.17';
export const CASE_VIEWBOX = '0 0 277.22 436.93';
/** The case outline, notch included. The top 63.4% (a square) is where the cover goes. */
export const CASE_PATH = 'M259.88,308.25c-2.38-1.29-3.94-4.36-3.94-7.78v-167.9c0-3.65,1.78-6.88,4.39-8l13.44-5.73c2.09-.9,3.45-2.95,3.45-5.22V3.36c0-1.86-1.51-3.36-3.36-3.36H3.36C1.5,0,0,1.5,0,3.36v430.21c0,1.86,1.5,3.36,3.36,3.36h270.5c1.85,0,3.36-1.5,3.36-3.36v-112.57c0-2.08-1.15-4-2.98-4.99L259.88,308.25Z';

const SPOKES = 'M0-23.7q-.93.03-1.85.14v5.98c0,1.03.83,1.85,1.85,1.85s1.84-.82,1.84-1.85v-6.04Q.92-23.69,0-23.7ZM19.53-13.41l-5.23,3.02c-.89.51-1.19,1.64-.67,2.52.51.89,1.63,1.19,2.52.68l5.23-3.02C20.85-11.32,20.23-12.39,19.53-13.41ZM-19.5-13.39c-.7,1.01-1.32,2.08-1.86,3.19l5.22,3.01c.88.51,2.01.21,2.52-.68.51-.88.2-2.01-.68-2.52ZM-15.09,6.95c-.35-.03-.72.05-1.05.24l-5.22,3.01c.54,1.11,1.16,2.18,1.86,3.19l5.2-3c.88-.52,1.19-1.64.68-2.52C-13.94,7.31-14.5,6.99-15.09,6.95ZM15.09,6.95c-.59.04-1.14.36-1.46.92-.52.88-.22,2,.67,2.52l5.2,3c.7-1.01,1.32-2.08,1.86-3.19l-5.21-3.01C15.81,7,15.45,6.92,15.09,6.95ZM0,15.73c-1.02,0-1.85.83-1.85,1.85v5.98q.92.1,1.85.13t1.84-.13v-5.98C1.84,16.56,1.02,15.73,0,15.73Z';

/** The cassette as SVG markup in a colour set. Each reel is a `.reel` group (the site spins them). */
export function cassetteSvg(id: string, colours?: ShellColors, label?: string): string {
  const [body, edge, band, foot, , hub] = colours ?? shellSet(id).slice(1);
  const reel = (x: number) => `<g transform="translate(${x} 113.43)"><g class="reel"><circle r="23.7" fill="#141c23"/><circle r="22.14" fill="${hub}"/><circle r="19.03" fill="#faedcd"/><path d="${SPOKES}" fill="#141c23"/><g class="spool"><circle r="15.06" fill="${hub}"/><circle r="3.74" fill="#fff"/></g></g></g>`; // spool: the wound tape (References/cassette.svg)
  const screw = ([x, y]: number[]) => `<circle cx="${x}" cy="${y}" r="6.03" fill="#658198"/><rect fill="#3f515f" x="${x - 0.87}" y="${y - 5.97}" width="1.75" height="11.93"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${CASSETTE_VIEWBOX}" aria-hidden="true">`
    + `<rect fill="${edge}" y="141.1" width="405.79" height="74.81" rx="5.53"/>`
    + `<rect fill="${body}" x="4.39" width="397.01" height="250.17" rx="17.03"/>`
    + `<path fill="${band}" d="M43.37,16.22h319.82l24.09,24.09v146.93H19.29V40.31Z"/>`
    + [[21.07, 17.97], [384.72, 17.97], [21.07, 232.19], [384.72, 232.19]].map(screw).join('')
    + `<path fill="${foot}" d="M79.26,197.23c-2.93,0-5.6,2.05-6,4.61l-7.59,48.33h274.45l-7.58-48.33c-.41-2.56-3.08-4.61-6.01-4.61Z"/>`
    + `<rect fill="${body}" x="82.63" y="78" width="240.53" height="70.86" rx="35.43"/>`
    + reel(116.92) + reel(288.87)
    + `<g fill="${body}"><circle cx="94.13" cy="232.68" r="5.44"/><circle cx="315.16" cy="232.68" r="5.44"/><circle cx="202.9" cy="212.87" r="5.44"/><rect x="123.65" y="214.82" width="21.37" height="7.38" rx="3.69"/><rect x="263.88" y="214.82" width="21.37" height="7.38" rx="3.69"/></g>`
    + `<rect fill="#faedcd" x="155.12" y="86.24" width="91.67" height="52.83"/>`
    + `<path fill="#552200" d="M155.11,86.24v52.83h14.8c3.76-7.75,5.86-16.45,5.86-25.64,0-9.81-2.41-19.06-6.66-27.19ZM219.8,86.24c-3.32,8.42-5.17,17.59-5.17,27.19,0,9.01,1.61,17.65,4.55,25.64h27.61v-52.83Z"/>`
    + `<path fill="#fff" d="M169.25,100.7h3.24v23.9h-3.24ZM181.28,100.7h3.25v23.9h-3.25ZM193.32,100.7h3.24v23.9h-3.24ZM205.35,100.7h3.24v23.9h-3.24ZM217.38,100.7h3.24v23.9h-3.24ZM229.41,100.7h3.25v23.9h-3.25Z"/>`
    + `<rect fill="${labelColour(label)}" x="49.52" y="25.81" width="305.8" height="42.68" rx="8.92"/>`
    + `<rect fill="#faedcd" x="19.29" y="161.5" width="367.99" height="25.73"/>`
    + `</svg>`;
}

/** The two colours that are no hue: saved in the same place, just past the rainbow's 0-359. */
export const BLACK = 360, WHITE = 361;
/** Black and white plastic: the red one's light × gain + lift, as numbers (link picture) and as the same thing in CSS. Null: a hue. */
export const greyOf = (hue?: number | null) => (hue === BLACK ? { gain: 0.6, lift: 0, css: 'grayscale(1) brightness(.6)' }
  : hue === WHITE ? { gain: 0.8, lift: 0.7, css: 'grayscale(1) brightness(1.33) contrast(.3) brightness(2)' } : null);

/** How see-through the plastic is, 0 (solid) to 100 (clear). Tapes that don't say wear this: tinted, the reels just showing. */
export const CLEAR = 35;
/** How strongly each plastic layer shows at `clear`: the see-through colour, the solid colour over it (gone at the usual tint), and from there on the clear plastic's own light. The site, the flight and the link picture all go by this. */
export const plastic = (clear = CLEAR) => ({ shell: Math.round(100 - clear ** 3 / 1e4) / 100, solid: Math.max(0, Math.round(100 - clear * 100 / CLEAR) / 100), glass: Math.max(0, Math.round((clear - CLEAR) * 100 / (100 - CLEAR)) / 100) });
