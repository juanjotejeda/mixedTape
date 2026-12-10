// The picture chat apps show for a smart link. Drawn only from the tape's own design:
// no Audius artwork or song title (API Terms).
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { Resvg } from '@resvg/resvg-js';
import satori from 'satori';

const require = createRequire(import.meta.url);
const font = (pkg: string, file: string) => readFileSync(require.resolve(`@fontsource/${pkg}/files/${file}`));
const fonts = [
  { name: 'Inter', data: font('inter', 'inter-latin-500-normal.woff'), weight: 500 as const },
  { name: 'Inter', data: font('inter', 'inter-latin-800-normal.woff'), weight: 800 as const },
  { name: 'Marker', data: font('permanent-marker', 'permanent-marker-latin-400-normal.woff'), weight: 400 as const },
];

export const SLEEVE_HEX: Record<string, string> = { kraft: '#e2dccf', chalk: '#f6f5f1', ink: '#2a2a2c', rose: '#efc7cc', sky: '#c4dbef', moss: '#cbd4b6' };
// Opaque versions of the see-through shells (the picture has no pile behind it).
export const SHELL_HEX: Record<string, string> = { smoke: '#7d7d86', clear: '#d9d8d3', black: '#202024', cherry: '#c93a40', ocean: '#3a70c4', lime: '#9cc63a' };

type El = { type: string; props: { style?: Record<string, unknown>; children?: unknown } };
const div = (style: Record<string, unknown>, children?: unknown): El => ({ type: 'div', props: { style: { display: 'flex', ...style }, children } });

export type PreviewTape = { sleeve: string; shell: string; words: string; fromName: string; toName: string };

const abs = (left: number, top: number, width: number, height: number, style: Record<string, unknown> = {}, children?: unknown) =>
  div({ position: 'absolute', left, top, width, height, boxSizing: 'border-box', ...style }, children);

export async function renderPreview(t: PreviewTape): Promise<Buffer> {
  // Same shapes as the case on the site, at 2x: sleeve 352x524, cassette 400x256 slid out to the right.
  const SX = 50, SY = 53;
  const reel = (left: number) => abs(left, 14, 48, 48, { borderRadius: 24, background: '#eeeeee', border: '10px solid #9a9a9a' });
  const screw = (left: number, top: number) => abs(left, top, 14, 14, { borderRadius: 7, background: '#2b2b2e' });
  const cassette = abs(SX + 32 + 240, SY + 140, 400, 256, { borderRadius: 18, background: SHELL_HEX[t.shell] }, [
    screw(12, 12), screw(374, 12), screw(12, 230), screw(374, 230),
    abs(28, 20, 344, 152, { borderRadius: 8, background: '#f5f4f0' }, [
      abs(18, 8, 308, 40, { fontFamily: 'Marker', fontSize: 26, color: '#2a2a2a', justifyContent: 'center' }, `For ${t.toName}`),
      abs(28, 56, 288, 76, { borderRadius: 38, background: '#56555b' }, [reel(14), abs(78, 22, 132, 32, { background: '#3b2c24', borderRadius: 4 }), reel(226)]),
    ]),
    abs(80, 204, 240, 52, { background: 'rgba(0,0,0,0.14)' }),
  ]);
  const sleeve = abs(SX, SY, 352, 524, { borderRadius: 6, background: SLEEVE_HEX[t.sleeve], boxShadow: '0 24px 48px rgba(0,0,0,0.28)' }, [
    abs(44, 32, 224, 224, { background: SHELL_HEX[t.shell] }),
    abs(44, 268, 224, 224, { background: '#f8f7f3', padding: 20, alignItems: 'center' },
      div({ fontFamily: 'Marker', fontSize: 32, lineHeight: 1.15, color: '#111' }, t.words || `For ${t.toName}`)),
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
