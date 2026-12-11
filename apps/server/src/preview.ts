// The picture chat apps show for a smart link. Drawn only from the tape's own design:
// no Audius artwork or song title (API Terms).
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { Resvg } from '@resvg/resvg-js';
import satori from 'satori';
import { CASE_PATH, CASE_VIEWBOX, cassetteSvg, shellSet } from '@mixedtape/shared';

const require = createRequire(import.meta.url);
const font = (pkg: string, file: string) => readFileSync(require.resolve(`@fontsource/${pkg}/files/${file}`));
const fonts = [
  { name: 'Inter', data: font('inter', 'inter-latin-500-normal.woff'), weight: 500 as const },
  { name: 'Inter', data: font('inter', 'inter-latin-800-normal.woff'), weight: 800 as const },
  { name: 'Marker', data: font('permanent-marker', 'permanent-marker-latin-400-normal.woff'), weight: 400 as const },
];

type El = { type: string; props: { style?: Record<string, unknown>; children?: unknown } };
const div = (style: Record<string, unknown>, children?: unknown): El => ({ type: 'div', props: { style: { display: 'flex', ...style }, children } });

export type PreviewTape = { sleeve: string; shell: string; label?: string; words: string; fromName: string; toName: string };

const abs = (left: number, top: number, width: number, height: number, style: Record<string, unknown> = {}, children?: unknown) =>
  div({ position: 'absolute', left, top, width, height, boxSizing: 'border-box', ...style }, children);

const dataUrl = (svg: string) => `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
const img = (left: number, top: number, width: number, height: number, svg: string): El =>
  ({ type: 'img', props: { src: dataUrl(svg), width, height, style: { position: 'absolute', left, top } } as never });

/** The grey case with the tape's colour where the cover art goes on the site. */
const caseSvg = (cover: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${CASE_VIEWBOX}">`
  + `<clipPath id="c"><path d="${CASE_PATH}"/></clipPath><g clip-path="url(#c)">`
  + `<rect width="277.22" height="436.93" fill="#d1d3d4"/><rect width="277.22" height="277" fill="${cover}"/></g></svg>`;

export async function renderPreview(t: PreviewTape): Promise<Buffer> {
  // Same shapes as on the site, at 2x: case 332x524, cassette 400x247 slid out to the right.
  const SX = 50, SY = 53, CW = 332, CH = 524;
  const [, body] = shellSet(t.shell);
  const cassette = div({ position: 'absolute', left: SX + 250, top: SY + 133, width: 400, height: 247 }, [
    img(0, 0, 400, 247, cassetteSvg(t.shell, undefined, t.label)),
    abs(56, 25, 288, 42, { fontFamily: 'Marker', fontSize: 24, color: '#2a2a2a', justifyContent: 'center', alignItems: 'center' }, t.words || `For ${t.toName}`),
  ]);
  const sleeve = div({ position: 'absolute', left: SX, top: SY, width: CW, height: CH }, [
    img(0, 0, CW, CH, caseSvg(body)),
    abs(24, 344, CW - 60, CH - 360, { alignItems: 'center', fontFamily: 'Inter', fontWeight: 800, fontSize: 30, lineHeight: 1.1, color: '#111' }, `From ${t.fromName}`),
  ]);
  const text = abs(790, 0, 380, 630, { flexDirection: 'column', justifyContent: 'center', fontFamily: 'Inter', color: '#1c1b19' }, [
    div({ fontSize: 24, fontWeight: 500, color: '#b4531a', letterSpacing: 3 }, 'MIXEDTAPE'),
    div({ marginTop: 16, fontSize: 58, fontWeight: 800, lineHeight: 1.05 }, `A tape for ${t.toName}`),
    div({ marginTop: 14, fontSize: 32, fontWeight: 500, color: '#55524c' }, `from ${t.fromName}`),
  ]);
  const svg = await satori(div({ width: 1200, height: 630, background: '#efede8', position: 'relative' }, [cassette, sleeve, text]) as never,
    { width: 1200, height: 630, fonts });
  return new Resvg(svg).render().asPng();
}
