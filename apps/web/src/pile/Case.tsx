import { memo, useEffect, useRef, useState, type SyntheticEvent, type ReactNode } from 'react';
import { NO_COVER, type Track } from './audius';
import { cassetteSvg, CLASSIC_STRIP, drawing, greyOf, HANDS, inkOn, labelArt, labelLines, PENS, PLAIN, type Style, plastic, WHITE, type DecorItem, type ShellColors } from '@mixedtape/shared';
import { stickerSrc } from '../stickers';
import { labelFor, paletteFor, readPalette, useCoverPalette } from './palette';
import { lookOf, type Look } from './looks';
import { queueCover } from './covers';
import { caseLook } from './spines';
import { TAPE } from './tapeLayers';

/** Your cassette drawing in the chosen colour set (markup from @mixedtape/shared, no user input in it). */
/** A sticker or typed words on the cassette, placed in % so it looks the same at any size. */
export const Piece = ({ d, ...rest }: { d: DecorItem } & React.HTMLAttributes<HTMLSpanElement>) => (
  <span {...rest} className={`piece ${d.k === 't' ? 'words' : 'sticker'} ${rest.className ?? ''}`}
    style={{ left: `${d.x}%`, top: `${d.y}%`, rotate: `${d.r}deg`, '--s': d.s } as React.CSSProperties}>
    {d.k === 's' && stickerSrc(d.v) ? <img src={stickerSrc(d.v)} alt="" draggable={false} /> : d.v}</span>
);

const Drawn = memo(({ html }: { html: string }) => <svg className="lay" viewBox="0 0 1590 976" aria-hidden="true" dangerouslySetInnerHTML={{ __html: html }} />);
/** The tape's title in the sender's handwriting, on the label's line. `by`: a mixtape's maker, written under it. */
const Title = ({ text, by, look, bare }: { text: string; by?: string; look: Style; bare: boolean }) => {
  const ink = inkOn(look.ink, bare), pen = PENS[look.pen];
  return <svg className="lay" viewBox="0 0 1590 976">{labelLines(text, look.hand, by).map(({ text, y, size }) => <text key={y} x="795" y={y} textAnchor="middle" fontFamily={`'${HANDS[look.hand].font}', 'Indie Flower', cursive`} fontSize={size} fill={ink} stroke={ink} strokeWidth={pen.bold * size} opacity={pen.solid}>{text}</text>)}</svg>;
};

/** The photo cassette's colour: a hue turn picked from the cover (the photo itself is red, hue 0). */
export const photoHue = (art?: string, words = '') => [...(art ?? words)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);

export function Cassette({ shell, colours, art, words = '', solo = false, decor = [], label, photo = false, lazy = false, hue: chosen, clear, sticker = true, dress: chosenDress, by }: { by?: string; dress?: Style | null; hue?: number; clear?: number | null; sticker?: boolean; lazy?: boolean; shell: string; colours?: ShellColors; art?: string; words?: string; solo?: boolean; decor?: DecorItem[]; label?: string; photo?: boolean }) {
  const fromCover = useCoverPalette(shell === 'cover' && !colours ? art : undefined);
  colours ??= fromCover;
  const dress = chosenDress ?? (by ? PLAIN : undefined);
  // The photo cassette's colour: the sender's choice on the slider, else one picked from the cover.
  const hue = chosen ?? photoHue(art, words), look = plastic(clear ?? undefined), grey = greyOf(hue), tint = grey?.css ?? `hue-rotate(${hue}deg)`;
  // Drawn from the 3D cassette (cass3d/): the insides, then the turning hubs, the coloured plastic, its shine, the sticker.
  const layer = (src: string, style?: React.CSSProperties, first = false) => <img className={first ? 'art' : 'lay'} src={src} alt="" loading={lazy ? 'lazy' : undefined} draggable={false} style={style} />;
  return (
    <div className={`cass${solo ? ' solo' : ''}${photo ? ' photo' : ''}${photo && !sticker ? ' bare' : ''}${hue === WHITE && look.shell > 0.5 ? ' white' : ''}`}>
      {photo ? <>{layer(TAPE.in, undefined, true)}
        {/* the wheels' teeth, which turn; their rings are in the picture below, so the light on them stays still */}
        {['l', 'r'].map(s => <span key={s} className={`reel hub ${s}`} />)}
        {/* the deck's drive spindles in the hub holes: they stay still while the reels turn round them */}
        {['l', 'r'].map(s => <span key={s} className={`spindle ${s}`} />)}
        {layer(TAPE.shell, { filter: tint, opacity: look.shell })}{look.solid > 0 && layer(TAPE.solid, { filter: tint, opacity: look.solid })}{look.glass > 0 && layer(TAPE.glass, { opacity: look.glass })}{sticker && (dress && dress.design !== 'classic' ? <Drawn html={labelArt(dress.design, !!by && dress.title)} /> : <>{layer(TAPE.label, grey ? undefined : { filter: tint })}{by && dress?.title && <Drawn html={CLASSIC_STRIP} />}</>)}{sticker && !!dress?.draw.length && <Drawn html={drawing(dress.draw)} />}</>
        : <span className="art" dangerouslySetInnerHTML={{ __html: cassetteSvg(shell, colours, label) }} />}
      {photo && dress ? dress.title && <Title text={words} by={by} look={dress} bare={!sticker && !(hue === WHITE && look.shell > 0.5)} /> : <span className="ct">{words}</span>}
      {decor.map((d, i) => <Piece key={i} d={d} />)}
    </div>
  );
}

// A content node can be down: fall back to the artwork mirrors Audius lists.
// A node without CORS refuses the cover when asked for it readably: show it anyway, without cover colours.
export function nextMirror(e: SyntheticEvent<HTMLImageElement>) { tryNext(e.currentTarget); }
export function tryNext(img: HTMLImageElement, hung = false) {
  // A failed load may just be missing CORS: retry the same node plainly. A hung node gets nothing from a retry.
  if (img.crossOrigin !== null && !hung) { img.removeAttribute('crossorigin'); img.src = img.src; return; }
  const [next, ...rest] = (img.dataset.mirrors || '').split(' ').filter(Boolean);
  const none = img.dataset.none ?? NO_COVER;
  if (!next) { if (!img.src.endsWith(none)) img.src = none; return; }
  img.dataset.mirrors = rest.join(' ');
  img.src = next + new URL(img.src).pathname;
}

/** The case (References/case.svg) with the cover art masked into its top, the words below, cassette tucked in from the right. `out` slides the cassette out.
 *  Without a `look` (boxes, pile, grid, player) the case wears its tape's own colour and type, the same as its spine; a sent tape keeps the sender's colour. */
/** `tape`: another cassette in place of its own (a mixtape's, as its maker dressed it). */
export function Case({ t, look, out = false, tape }: { t: Track; look?: Look; out?: boolean; tape?: ReactNode }) {
  const [colours, setColours] = useState(() => (look ? undefined : paletteFor(t.art)));
  const l = look ?? lookOf(t);
  const title = noWidow(l.words || t.title), own = look ? undefined : caseLook(t.i, title);
  // A node can also hang without ever failing: if the cover isn't in after 5 s, try the next mirror (then our own picture).
  const img = useRef<HTMLImageElement>(null);
  // In the pile a cover waits its turn (middle of the screen first); an opened or sent tape loads right away.
  const [go, setGo] = useState(out || !!look);
  useEffect(() => (go ? undefined : queueCover(img.current!, () => setGo(true))), [go]);
  useEffect(() => {
    if (!go) return;
    // ponytail: one interval per case until its cover is in; fine for the pile's size.
    const id = setInterval(() => {
      const el = img.current;
      if (!el || el.complete) return clearInterval(id);
      const r = el.getBoundingClientRect();
      if (out || (r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth)) tryNext(el, true);
    }, 5000);
    return () => clearInterval(id);
  }, [t.art, out, go]);
  return (
    <div className={`sleeve${out ? ' out' : ''}${look ? '' : ' plastic'}`} style={own && { '--card': own.card, '--ink': own.ink } as React.CSSProperties}>
      {tape ?? <Cassette photo={!look} hue={own?.h} lazy={!out} shell={l.sh} colours={colours} art={t.art} words={l.tape} decor={l.decor} label={l.label ?? (look ? undefined : labelFor(colours))} />}
      <div className="box">
        <img ref={img} src={go ? t.art : undefined} alt="" crossOrigin={look ? undefined : 'anonymous'}
          onLoad={look || colours ? undefined : (e) => setColours(readPalette(e.currentTarget, t.art))}
          data-mirrors={t.mirrors.join(' ')} onError={nextMirror} />
        <div className="lab"><span className="t" style={own && { font: own.font }}>{title}</span><span className="a">by {t.artist}</span></div>
      </div>
    </div>
  );
}

/** Keep the last two words of a title together (unless they're too long for one line), so no word sits alone on the last line. Word joiners stop a break after a dash too. */
const noWidow = (s: string) => s.trim().replace(/(\S+)\s+(\S+)$/, (m, a: string, b: string) => (a.length + b.length > 13 ? m : `${a}\u2060\u00a0\u2060${b}`));
