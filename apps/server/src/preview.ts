// The picture chat apps show for a smart link. Drawn only from the tape's own design:
// no Audius artwork or song title (API Terms).
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { Resvg } from '@resvg/resvg-js';
import satori from 'satori';
import { cassetteSvg } from '@mixedtape/shared';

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

export async function renderPreview(t: PreviewTape): Promise<Buffer> {
  // The tape's own cassette, big, with its name on the label; who it's for on the right.
  const S = 1.45, CW = Math.round(400 * S), CH = Math.round(247 * S), CX = 60, CY = Math.round((630 - CH) / 2);
  const label = t.words || `For ${t.toName}`;
  const fs = Math.round(Math.min(34, 34 * 20 / label.length)); // long names shrink to stay on one line
  const cassette = div({ position: 'absolute', left: CX, top: CY, width: CW, height: CH }, [
    img(0, 0, CW, CH, cassetteSvg(t.shell, undefined, t.label)),
    abs(56 * S, 25 * S, 288 * S, 42 * S, { fontFamily: 'Marker', fontSize: fs, whiteSpace: 'nowrap', color: '#2a2a2a', justifyContent: 'center', alignItems: 'center' }, label),
  ]);
  const text = abs(CX + CW + 50, 0, 1200 - (CX + CW + 50) - 50, 630, { flexDirection: 'column', justifyContent: 'center', fontFamily: 'Inter', color: '#1c1b19' }, [
    div({ fontSize: 58, fontWeight: 800, lineHeight: 1.05 }, `A tape for ${t.toName}`),
    div({ marginTop: 14, fontSize: 32, fontWeight: 500, color: '#55524c' }, `from ${t.fromName}`),
  ]);
  const svg = await satori(div({ width: 1200, height: 630, background: '#efede8', position: 'relative' }, [cassette, text]) as never,
    { width: 1200, height: 630, fonts });
  return new Resvg(svg).render().asPng();
}
