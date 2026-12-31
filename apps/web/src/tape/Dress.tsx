// Dressing the cassette on a computer: one-click looks, the printed label, the handwriting, drawing on the label, the song list's paper.
import { DRAW_LINES, DRAW_NUMBERS, HANDS, INKS, LABEL_DESIGNS, labelArt, LOOKS, PAPERS, PENS, type Ink, type Pen, type Stroke, type Style } from '@mixedtape/shared';
import { Cassette } from '../pile/Case';
import { TAPE } from '../pile/tapeLayers';

export type Rich = { style: Style; onStyle: (s: Style) => void; look?: string; onLook: (l: (typeof LOOKS)[number]) => void; back?: React.ReactNode };
const list = <T extends object>(o: T) => Object.entries(o) as [Extract<keyof T, string>, T[keyof T]][];

export const LooksTab = ({ rich }: { rich: Rich }) => (
  <div className="looks">{LOOKS.map((l) => (
    <button key={l.name} type="button" aria-pressed={rich.look === l.name} onClick={() => rich.onLook(l)}>
      <span className="mini" aria-hidden="true"><Cassette shell="cover" photo solo hue={l.hue} clear={l.clear} decor={l.decor} dress={{ ...rich.style, ...l.style, title: false, draw: [] }} /></span>{l.name}</button>
  ))}</div>
);

const used = (d: Stroke[]) => d.reduce((n, k) => n + k.p.length, 0);
export function LabelTab({ rich, hue, clear, on, onOn, drawing, setDrawing }: { rich: Rich; hue?: number; clear?: number; on: boolean; onOn: (on: boolean) => void; drawing: boolean; setDrawing: (on: boolean) => void }) {
  const { style, onStyle } = rich, set = (p: Partial<Style>) => onStyle({ ...style, ...p });
  const full = style.draw.length >= DRAW_LINES || used(style.draw) >= DRAW_NUMBERS - 4;
  return (
    <>
      <div className="designs">
        <button type="button" title="No label" aria-label="No label" aria-pressed={!on} onClick={() => { setDrawing(false); set({ title: false }); onOn(false); }}><i aria-hidden="true"><Cassette shell="cover" photo solo hue={hue} clear={clear} sticker={false} /></i></button>
        {list(LABEL_DESIGNS).map(([id, name]) => (
        <button key={id} type="button" title={name} aria-label={`Label: ${name}`} aria-pressed={on && style.design === id} onClick={() => { set({ design: id, ...(!on && { title: true }) }); onOn(true); }}>
          {id === 'classic' ? <span style={{ backgroundImage: `url(${TAPE.label})` }} /> : <svg viewBox="91 98 1408 590" preserveAspectRatio="none" aria-hidden="true" dangerouslySetInnerHTML={{ __html: labelArt(id) }} />}</button>
      ))}</div>
      <div className="write">
        <span className="hands" role="group" aria-label="Handwriting">{list(HANDS).map(([id, h]) => <button key={id} type="button" aria-pressed={style.hand === id} aria-label={`${h.name} handwriting`} title={h.name} style={{ fontFamily: `'${h.font}'`, fontSize: 17 * h.size }} onClick={() => set({ hand: id, title: true })}>Abc</button>)}</span>
        <label className="switch"><input type="checkbox" role="switch" checked={style.title} onChange={(e) => set({ title: e.target.checked })} />Title</label>
      </div>
      <div className="write">
        <span className="pens" role="group" aria-label="Pen">{list(PENS).map(([id, p]) => <button key={id} type="button" aria-pressed={style.pen === id} aria-label={p.name} title={p.name} onClick={() => set({ pen: id as Pen })}><i style={{ height: p.line / 2.5 }} /></button>)}</span>
        <span className="inks" role="group" aria-label="Ink">{list(INKS).map(([id, [name, c]]) => <button key={id} type="button" className="tone" aria-pressed={style.ink === id} aria-label={`${name} ink`} title={name} style={{ background: c }} onClick={() => set({ ink: id as Ink })} />)}</span>
        <button type="button" className="tool" aria-pressed={drawing} title="Draw on the label with your mouse" onClick={() => { onOn(true); setDrawing(!drawing); }}>{drawing ? 'Done' : 'Draw'}</button>
        {style.draw.length > 0 && <><button type="button" className="tool" onClick={() => set({ draw: style.draw.slice(0, -1) })}>Undo</button><button type="button" className="tool" onClick={() => set({ draw: [] })}>Clear</button></>}
      </div>
      {drawing && full && <span className="hint" role="status">The label is full. Undo a line to draw more.</span>}
    </>
  );
}

export const PaperTab = ({ rich }: { rich: Rich }) => (
  <>
    <div className="papers" role="group" aria-label="Paper">{list(PAPERS).map(([id, [name, c]]) => <button key={id} type="button" aria-pressed={rich.style.paper === id} onClick={() => rich.onStyle({ ...rich.style, paper: id })}><i className={`caseback ${id}`} style={{ '--paper': c } as React.CSSProperties} />{name}</button>)}</div>
    <span className="hint">Your friend sees this song list next to the player. It uses the handwriting and ink from Label.</span>
  </>
);

/** The sheet to draw on, over the cassette: each press of the mouse is a line, in the chosen pen and ink. */
export function Draw({ style, onStyle }: { style: Style; onStyle: (s: Style) => void }) {
  const down = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.button) return;
    e.preventDefault();
    const el = e.currentTarget, before = style.draw, mine: Stroke[] = [];
    const at = (m: { clientX: number; clientY: number }) => { const r = el.getBoundingClientRect(), n = (v: number, of: number, max: number) => Math.round(Math.min(1, Math.max(0, v / of)) * max); return [n(m.clientX - r.left, r.width, 1590), n(m.clientY - r.top, r.height, 976)]; };
    const start = (p: number[]) => { if (before.length + mine.length < DRAW_LINES && used(before) + used(mine) + 2 <= DRAW_NUMBERS) mine.push({ c: style.ink, w: style.pen, p }); };
    const show = () => onStyle({ ...style, draw: [...before, ...mine.map((k) => ({ ...k, p: [...k.p] }))] });
    start(at(e));
    if (!mine.length) return;
    show();
    el.setPointerCapture(e.pointerId);
    el.onpointermove = (m) => {
      for (const c of m.getCoalescedEvents?.() ?? [m]) {
        const [x, y] = at(c), { p } = mine[mine.length - 1];
        if (Math.hypot(x - p[p.length - 2], y - p[p.length - 1]) < 7 || used(before) + used(mine) + 2 > DRAW_NUMBERS) continue;
        p.push(x, y);
        if (p.length >= 1200) start([x, y]); // a very long line carries on as the next one
      }
      show();
    };
    el.onpointerup = el.onpointercancel = () => { el.onpointermove = null; };
  };
  return <svg className="sheet-draw" viewBox="0 0 1590 976" role="img" aria-label="Draw on the label with the mouse" onPointerDown={down} />;
}
