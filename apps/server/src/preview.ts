// The picture chat apps show for a smart link: the tape as the sender made it (colour, stickers, name on the label).
// Drawn only from the tape's own design: no Audius artwork, song title or artist (API Terms).
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { Resvg } from '@resvg/resvg-js';
import satori from 'satori';
import { drawing, greyOf, HANDS, inkOn, labelArt, plastic, titleSize, WHITE, type DecorItem, type Style } from '@mixedtape/shared';

const require = createRequire(import.meta.url);
const font = (pkg: string, file: string) => readFileSync(require.resolve(`@fontsource/${pkg}/files/${file}`));
const fonts = [
  { name: 'Inter', data: font('inter', 'inter-latin-500-normal.woff'), weight: 500 as const },
  { name: 'Inter', data: font('inter', 'inter-latin-800-normal.woff'), weight: 800 as const },
  { name: 'Hand', data: font('indie-flower', 'indie-flower-latin-400-normal.woff'), weight: 400 as const },
  ...['caveat', 'reenie-beanie', 'covered-by-your-grace', 'homemade-apple'].map((f) => ({ name: f, data: font(f, `${f}-latin-400-normal.woff`), weight: 400 as const })),
];
const layer = (n: string) => `data:image/png;base64,${readFileSync(new URL(`./tape-${n}.png`, import.meta.url)).toString('base64')}`; // the site's cassette layers, smaller (web/cass3d)
const cass = { in: layer('in'), hub: layer('hub'), shell: layer('shell'), solid: layer('solid'), glass: layer('glass'), label: layer('label') };
const sticker = (id: string) => {
  const file = fileURLToPath(new URL(`../../web/src/stickers/${id}.svg`, import.meta.url));
  return existsSync(file) ? `data:image/svg+xml;base64,${readFileSync(file).toString('base64')}` : '';
};

type El = { type: string; props: { style?: Record<string, unknown>; children?: unknown } };
const div = (style: Record<string, unknown>, children?: unknown): El => ({ type: 'div', props: { style: { display: 'flex', ...style }, children } });

export type PreviewTape = { label?: string; hue?: number | null; clear?: number | null; sticker?: boolean; style?: Style | null; tracks?: string[]; words: string; fromName: string; madeBy?: string | null; toName: string; decor?: DecorItem[] };

// The cassette on the picture, tilted a little. The label and stickers sit where the site puts them (pile.css .cass.photo).
const W = 610, H = (W * 976) / 1590, X = 56, Y = (630 - H) / 2;

export async function renderPreview(t: PreviewTape): Promise<Buffer> {
  const label = t.words || `For ${t.toName}`;
  const n = t.tracks?.length, [top, name1, below] = n ? ['A mixtape by', t.madeBy ?? t.fromName, `${n} ${n === 1 ? 'song' : 'songs'}`] : ['A tape for', t.toName, `from ${t.fromName}`];
  const size = (s: string, max: number, room: number) => Math.round(Math.min(max, (room / s.length) * 1.75)); // long names shrink to stay on one line
  const text = await satori(div({ width: 1200, height: 630, position: 'relative', fontFamily: 'Inter' }, [
    div({ position: 'absolute', left: 716, top: 0, width: 440, height: 630, flexDirection: 'column', justifyContent: 'center' }, [
      div({ fontSize: 44, fontWeight: 500, color: '#c9c5bc' }, top),
      div({ fontSize: size(name1, 104, 440), fontWeight: 800, lineHeight: 1.15, color: '#ffc301' }, name1),
      div({ marginTop: 10, fontSize: size(below, 44, 440), fontWeight: 500, color: '#fff' }, below),
    ]),
  ]) as never, { width: 1200, height: 630, fonts });
  const bare = t.sticker === false && !(t.hue === WHITE && plastic(t.clear ?? undefined).shell > 0.5), st = t.style, u = W / 1590, hand = st && HANDS[st.hand];
  const name = st && hand ? st.title ? await satori(div({ width: W, height: 60, justifyContent: 'center', alignItems: 'center', fontFamily: st.hand === 'round' ? 'Hand' : hand.font.toLowerCase().replaceAll(' ', '-'), fontSize: titleSize(label, st.hand) * u, color: inkOn(st.ink, bare), whiteSpace: 'nowrap' }, label) as never, { width: W, height: 60, fonts }) : '' : await satori(div({ width: W, height: 60, justifyContent: 'center', alignItems: 'center', fontFamily: 'Hand', fontSize: size(label, 34, W * 0.72), color: bare ? '#fff' : '#1c1b19', whiteSpace: 'nowrap' }, label) as never,
    { width: W, height: 60, fonts });
  const inner = (svg: string, x: number, y: number) => svg.replace('<svg ', `<svg x="${x}" y="${y}" `);
  const stickers = (t.decor ?? []).filter((d) => d.k === 's').map((d) => {
    const s = W * 0.18 * d.s, src = sticker(d.v);
    return src && `<image href="${src}" x="${-s / 2}" y="${-s / 2}" width="${s}" height="${s}" transform="translate(${X + (d.x / 100) * W} ${Y + (d.y / 100) * H}) rotate(${d.r})"/>`;
  }).join('');
  const look = plastic(t.clear ?? undefined), grey = greyOf(t.hue);
  const pic = (href: string, more = '') => `<image href="${href}" x="${X}" y="${Y}" width="${W}" height="${H}" ${more}/>`;
  const art = (s: string) => `<svg x="${X}" y="${Y}" width="${W}" height="${H}" viewBox="0 0 1590 976">${s}</svg>`;
  const hubs = [0.1916, 0.6041].map((x) => `<image href="${cass.hub}" x="${X + x * W}" y="${Y + 0.2899 * H}" width="${0.1944 * W}" height="${0.1944 * W}"/>`).join(''); // as in pile.css .hub
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
    <defs><filter id="hue" color-interpolation-filters="sRGB">${grey ? `<feColorMatrix type="matrix" values="${`${0.2126 * grey.gain} ${0.7152 * grey.gain} ${0.0722 * grey.gain} 0 ${grey.lift} `.repeat(3)}0 0 0 1 0"/>` : `<feColorMatrix type="hueRotate" values="${t.hue ?? 0}"/>`}</filter></defs>
    <rect width="1200" height="630" fill="#141312"/>
    <g transform="rotate(-4 ${X + W / 2} 315)">
      ${pic(cass.in)}${hubs}${pic(cass.shell, `filter="url(#hue)" opacity="${look.shell}"`)}${look.solid > 0 ? pic(cass.solid, `filter="url(#hue)" opacity="${look.solid}"`) : ''}${look.glass > 0 ? pic(cass.glass, `opacity="${look.glass}"`) : ''}${t.sticker === false ? '' : (st && st.design !== 'classic' ? art(labelArt(st.design)) : pic(cass.label, grey ? '' : 'filter="url(#hue)"')) + (st ? art(drawing(st.draw)) : '')}
      ${name && inner(name, X, st && hand ? Y + 226 * u - hand.drop * titleSize(label, st.hand) * u - 30 : Y + H * 0.184 + W * 0.0164 - 30)}${stickers}
    </g>${text}</svg>`;
  return new Resvg(svg).render().asPng();
}
