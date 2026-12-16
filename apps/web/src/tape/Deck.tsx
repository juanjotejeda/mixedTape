import { useRef, useState } from 'react';
import { STICKER_NAMES, STICKERS, type DecorItem } from '@mixedtape/shared';
import { stickerSrc } from '../stickers';
import { Cassette, Piece } from '../pile/Case';

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const round = (n: number) => Math.round(n * 10) / 10;

/** A big cassette to decorate: tap a sticker, then drag it anywhere. The selected one gets handles: turn (top), size (corner), remove (×).
 *  `children` come after the stickers. */
export function Deck({ shell, art, name, onName, labelColour, decor, onChange, children }: { shell: string; art?: string; name: string; onName: (v: string) => void; labelColour?: string; decor: DecorItem[]; onChange: (d: DecorItem[]) => void; children?: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [sel, setSel] = useState<number | null>(null);
  const full = decor.length >= 24;

  const put = (i: number, p: Partial<DecorItem>) => onChange(decor.map((d, j) => (j === i ? { ...d, ...p } : d)));
  const add = (d: Omit<DecorItem, 'x' | 'y' | 'r' | 's'>) => {
    if (full) return;
    // New pieces land near the middle, a little scattered so they don't stack exactly.
    onChange([...decor, { ...d, x: round(35 + Math.random() * 30), y: round(45 + Math.random() * 25), r: Math.round((Math.random() - 0.5) * 24), s: 1 }]);
    setSel(decor.length);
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
      <div ref={box} onPointerDown={(e) => { if (e.target === e.currentTarget || !(e.target as HTMLElement).closest('.piece')) setSel(null); }}>
        <div style={{ position: 'relative', maxWidth: 460 }}>
          <Cassette shell={shell} art={art} label={labelColour} solo />
          <div style={{ position: 'absolute', inset: 0, zIndex: 2, containerType: 'inline-size' }}>
            {/* The tape's name is typed straight onto the label. */}
            <input className="label-in" name="words" type="text" maxLength={30} value={name} placeholder="Name your tape"
              aria-label="Name your tape" autoComplete="off" onChange={(e) => onName(e.target.value)} />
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
      </div>
      <span className="hint">Tap the label to name your tape. Left empty, it’s the song’s name.</span>
      <span className="f">Add some stickers to your cassette</span>
      <div className="stk">
        {STICKERS.map((v) => <button key={v} type="button" aria-label={`Add sticker: ${STICKER_NAMES[v]}`} title={STICKER_NAMES[v]} disabled={full} onClick={() => add({ k: 's', v })}><img src={stickerSrc(v)} alt="" /></button>)}
      </div>
      <span className="hint">{full ? 'That’s the most a cassette can hold (24).' : 'Drag a sticker to move it. Use its handles to turn it, resize it or remove it.'}</span>
      {children}
    </div>
  );
}
