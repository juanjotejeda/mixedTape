import { useEffect, useRef, useState } from 'react';
import { BLACK, STICKER_NAMES, STICKERS, WHITE, type DecorItem } from '@mixedtape/shared';
import { stickerSrc } from '../stickers';
import { Cassette, Piece } from '../pile/Case';
import { TAPE } from '../pile/tapeLayers';
import type { ShellColors, Style } from '@mixedtape/shared';
import { Draw, LabelTab, LooksTab, PaperTab, type Rich } from './Dress';

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const round = (n: number) => Math.round(n * 10) / 10;

/** A big cassette to decorate: tap a sticker, then drag it anywhere. The selected one gets handles: turn (top), size (corner), remove (×).
 *  `below` comes right under the cassette, `children` after the stickers. */
export function Deck({ shell, art, name, onName, labelColour, decor, onChange, children, photo = false, colours, hue, onHue, clear, onClear, sticker, onSticker, words, dress, by, rich, below }: { below?: React.ReactNode; by?: string; dress?: Style | null; rich?: Rich; hue?: number; onHue?: (h: number) => void; clear?: number; onClear?: (c: number) => void; sticker?: boolean; onSticker?: (on: boolean) => void; words?: string; shell: string; art?: string; name?: string; onName?: (v: string) => void; labelColour?: string; decor: DecorItem[]; onChange: (d: DecorItem[]) => void; children?: React.ReactNode; photo?: boolean; colours?: ShellColors }) {
  useEffect(() => { if (onClear) for (const u of [TAPE.solid, TAPE.glass]) new Image().src = u; }, [!onClear]); // the slider's two ends, ready before it is moved
  const box = useRef<HTMLDivElement>(null);
  const tape = useRef<HTMLDivElement>(null);
  // A sticker can also be dragged from the tray onto the tape: a copy follows the pointer and lands where it's let go.
  const [ghost, setGhost] = useState<{ v: string; x: number; y: number; w: number } | null>(null);
  const dragged = useRef(false);
  const [sel, setSel] = useState<number | null>(null);
  const full = decor.length >= 24;

  const put = (i: number, p: Partial<DecorItem>) => onChange(decor.map((d, j) => (j === i ? { ...d, ...p } : d)));
  const add = (d: Omit<DecorItem, 'x' | 'y' | 'r' | 's'>) => {
    if (full) return;
    // New pieces land near the middle, a little scattered so they don't stack exactly.
    onChange([...decor, { ...d, x: round(35 + Math.random() * 30), y: round(45 + Math.random() * 25), r: Math.round((Math.random() - 0.5) * 24), s: 1 }]);
    setSel(decor.length);
  };
  const pick = (v: string) => (e: React.PointerEvent<HTMLButtonElement>) => {
    if (full || e.button) return;
    const el = e.currentTarget, sx = e.clientX, sy = e.clientY;
    dragged.current = false;
    el.setPointerCapture(e.pointerId);
    el.onpointermove = (m) => {
      if (!dragged.current && Math.hypot(m.clientX - sx, m.clientY - sy) < 6) return;
      dragged.current = true;
      setGhost({ v, x: m.clientX, y: m.clientY, w: tape.current!.offsetWidth * 0.18 });
    };
    el.onpointerup = el.onpointercancel = (u) => {
      el.onpointermove = el.onpointerup = el.onpointercancel = null;
      setGhost(null);
      if (!dragged.current || u.type === 'pointercancel') return;
      const r = tape.current!.getBoundingClientRect();
      const x = ((u.clientX - r.left) / r.width) * 100, y = ((u.clientY - r.top) / r.height) * 100;
      if (x < 0 || x > 100 || y < 0 || y > 100) return; // let go off the tape: nothing added
      onChange([...decor, { k: 's', v, x: round(x), y: round(y), r: Math.round((Math.random() - 0.5) * 24), s: 1 }]);
      setSel(decor.length);
    };
  };
  const drag = (i: number) => (e: React.PointerEvent<HTMLSpanElement>) => {
    e.preventDefault();
    setSel(i);
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    const r = box.current!.getBoundingClientRect();
    const start = { px: e.clientX, py: e.clientY, x: decor[i].x, y: decor[i].y };
    el.onpointermove = (m) =>
      put(i, { x: round(clamp(start.x + ((m.clientX - start.px) / r.width) * 100, 0, 100)), y: round(clamp(start.y + ((m.clientY - start.py) / r.height) * 100, 0, 100)) });
    el.onpointerup = el.onpointercancel = () => { el.onpointermove = null; };
  };
  // Arrow keys move the selected piece, for keyboards.
  const keys = (i: number) => (e: React.KeyboardEvent) => {
    const step = e.shiftKey ? 5 : 1, d = decor[i];
    const mv: Record<string, Partial<DecorItem>> = { ArrowLeft: { x: clamp(d.x - step, 0, 100) }, ArrowRight: { x: clamp(d.x + step, 0, 100) }, ArrowUp: { y: clamp(d.y - step, 0, 100) }, ArrowDown: { y: clamp(d.y + step, 0, 100) } };
    if (mv[e.key]) { e.preventDefault(); put(i, mv[e.key]); }
    if (e.key === '+' || e.key === '=') { e.preventDefault(); put(i, { s: clamp(round(d.s + 0.2), 0.5, 3) }); }
    if (e.key === '-') { e.preventDefault(); put(i, { s: clamp(round(d.s - 0.2), 0.5, 3) }); }
    if (e.key === '[' || e.key === ']') { e.preventDefault(); put(i, { r: clamp(d.r + (e.key === '[' ? -15 : 15), -180, 180) }); }
    if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); remove(i); }
  };
  const remove = (i: number) => { onChange(decor.filter((_, j) => j !== i)); setSel(null); };
  // Computers: the controls sit behind tabs, the ready-made looks first.
  const [tab, setTab] = useState<'Looks' | 'Cassette' | 'Label' | 'Case'>('Looks');
  const [drawing, setDrawing] = useState(false);
  const show = (t: typeof tab) => { setTab(t); setDrawing(false); setSel(null); };
  const s = sel !== null ? decor[sel] : null;
  // Handles: turn follows the pointer's angle round the sticker's centre; size follows its distance from the centre.
  const frame = useRef<HTMLSpanElement>(null);
  const handle = (kind: 'turn' | 'size') => (e: React.PointerEvent<HTMLButtonElement>) => {
    if (sel === null || !s) return;
    e.preventDefault(); e.stopPropagation();
    const el = e.currentTarget, i = sel, f = frame.current!.getBoundingClientRect();
    const cx = f.left + f.width / 2, cy = f.top + f.height / 2;
    const dist0 = Math.hypot(e.clientX - cx, e.clientY - cy) || 1, s0 = s.s;
    el.setPointerCapture(e.pointerId);
    el.onpointermove = (m) => kind === 'turn'
      ? put(i, { r: Math.round((Math.atan2(m.clientX - cx, cy - m.clientY) * 180) / Math.PI) })
      : put(i, { s: clamp(round((s0 * Math.hypot(m.clientX - cx, m.clientY - cy)) / dist0), 0.5, 3) });
    el.onpointerup = el.onpointercancel = () => { el.onpointermove = null; };
  };

  return (
    <div className="editor">
      {rich && tab === 'Case' ? rich.back : <div ref={box} onPointerDown={(e) => { if (e.target === e.currentTarget || !(e.target as HTMLElement).closest('.piece')) setSel(null); }}>
        <div ref={tape} style={{ position: 'relative', maxWidth: 460 }}>
          <Cassette shell={shell} art={art} label={labelColour} colours={colours} photo={photo} hue={hue} clear={clear} sticker={sticker} dress={dress} by={by} words={words} solo />
          {rich && drawing && <Draw style={rich.style} onStyle={rich.onStyle} />}
          <div className={photo ? 'on-photo' : undefined} style={{ position: 'absolute', inset: 0, zIndex: 2, containerType: 'inline-size' }}>
            {/* The tape's name is typed straight onto the label (unless it's asked for elsewhere). */}
            {onName && <input className="label-in" name="words" type="text" maxLength={30} value={name} placeholder="Name your tape"
              aria-label="Name your tape" autoComplete="off" onChange={(e) => onName(e.target.value)} />}
            {decor.map((d, i) => (
              <Piece key={i} d={d} className={i === sel ? 'sel' : ''} tabIndex={0} role="button"
                aria-label={`${d.k === 't' ? 'Words' : 'Sticker'} ${d.v}. Drag or use arrow keys to move, + and − to resize, [ and ] to turn, Delete to remove.`}
                onPointerDown={drag(i)} onFocus={() => setSel(i)} onKeyDown={keys(i)} />
            ))}
            {s && sel !== null && (
              <span ref={frame} className="frame" style={{ left: `${s.x}%`, top: `${s.y}%`, rotate: `${s.r}deg`, '--s': s.s } as React.CSSProperties}>
                <button type="button" className="h turn" aria-label="Turn (drag)" onPointerDown={handle('turn')} />
                <button type="button" className="h size" aria-label="Resize (drag)" onPointerDown={handle('size')} />
                <button type="button" className="h del" aria-label="Remove sticker" onPointerDown={(e) => e.stopPropagation()} onClick={() => remove(sel)}>×</button>
              </span>
            )}
          </div>
        </div>
      </div>}
      {below}
      {rich && <div className="tabs" role="tablist" aria-label="Customize">{(['Looks', 'Cassette', 'Label', ...(rich.back ? ['Case' as const] : [])] as const).map((t) => <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => show(t)}>{t}</button>)}</div>}
      {rich && tab === 'Looks' && <LooksTab rich={rich} />}
      {rich && tab === 'Label' && <LabelTab rich={rich} hue={hue} clear={clear} on={!!sticker} onOn={onSticker!} drawing={drawing} setDrawing={(on) => { setSel(null); setDrawing(on); }} />}
      {rich && tab === 'Case' && <PaperTab rich={rich} />}
      {(!rich || tab === 'Cassette') && <>
      {onHue && <div className="hues">
        <input type="range" className={`hue${(hue ?? 0) > 359 ? ' off' : ''}`} min={0} max={359} value={Math.min(hue ?? 0, 359)} aria-label="Colour of the tape" onChange={(e) => onHue(+e.target.value)} />
        {([['Black', BLACK], ['White', WHITE]] as const).map(([n, h]) => <button key={n} type="button" className={`tone ${n.toLowerCase()}`} aria-label={`${n} tape`} title={n} aria-pressed={hue === h} onClick={() => onHue(h)} />)}
      </div>}
      {onClear && onSticker && <div className="plast">
        <span aria-hidden="true">Solid</span>
        <input type="range" className="hue see" min={0} max={100} value={clear} aria-label="How see-through the plastic is" aria-valuetext={`${clear}% clear`} onChange={(e) => onClear(+e.target.value)} />
        <span aria-hidden="true">Clear</span>
        <label className="switch"><input type="checkbox" role="switch" checked={sticker} onChange={(e) => onSticker(e.target.checked)} />Label</label>
      </div>}
      {!rich && <span className="f">Add some stickers to your cassette</span>}
      <div className="stk" style={{ '--n': STICKERS.length } as React.CSSProperties}>
        {STICKERS.map((v) => <button key={v} type="button" aria-label={`Add sticker: ${STICKER_NAMES[v]}`} title={STICKER_NAMES[v]} disabled={full} onPointerDown={pick(v)} onClick={() => { if (dragged.current) dragged.current = false; else add({ k: 's', v }); }}><img src={stickerSrc(v)} alt="" draggable={false} /></button>)}
      </div></>}
      {ghost && <img className="ghost" src={stickerSrc(ghost.v)} alt="" style={{ left: ghost.x, top: ghost.y, width: ghost.w }} />}
      {full && <span className="hint">That’s the most a cassette can hold (24).</span>}
      {children}
    </div>
  );
}
