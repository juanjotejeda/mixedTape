import { useRef, useState } from 'react';
import { STICKER_NAMES, STICKERS, type DecorItem } from '@mixedtape/shared';
import { stickerSrc } from '../stickers';
import { Cassette, Piece } from '../pile/Case';

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const round = (n: number) => Math.round(n * 10) / 10;

/** A big cassette to decorate: tap a sticker or add words, then drag them anywhere. The selected piece gets size, turn and remove. */
export function Deck({ shell, art, label, labelColour, decor, onChange }: { shell: string; art?: string; label: string; labelColour?: string; decor: DecorItem[]; onChange: (d: DecorItem[]) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [sel, setSel] = useState<number | null>(null);
  const [text, setText] = useState('');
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
    if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); remove(i); }
  };
  const remove = (i: number) => { onChange(decor.filter((_, j) => j !== i)); setSel(null); };
  const s = sel !== null ? decor[sel] : null;

  return (
    <div className="deck">
      <div ref={box} onPointerDown={(e) => { if (e.target === e.currentTarget || !(e.target as HTMLElement).closest('.piece')) setSel(null); }}>
        <div style={{ position: 'relative', maxWidth: 460 }}>
          <Cassette shell={shell} art={art} words={label} label={labelColour} solo />
          <div style={{ position: 'absolute', inset: 0, zIndex: 2, containerType: 'inline-size' }}>
            {decor.map((d, i) => (
              <Piece key={i} d={d} className={i === sel ? 'sel' : ''} tabIndex={0} role="button"
                aria-label={`${d.k === 't' ? 'Words' : 'Sticker'} ${d.v}. Drag or use arrow keys to move.`}
                onPointerDown={drag(i)} onFocus={() => setSel(i)} onKeyDown={keys(i)} />
            ))}
          </div>
        </div>
      </div>
      {s && sel !== null && (
        <div className="tools" role="group" aria-label="Selected piece">
          <button type="button" aria-label="Smaller" onClick={() => put(sel, { s: clamp(round(s.s - 0.2), 0.5, 3) })}>−</button>
          <button type="button" aria-label="Bigger" onClick={() => put(sel, { s: clamp(round(s.s + 0.2), 0.5, 3) })}>+</button>
          <button type="button" aria-label="Turn left" onClick={() => put(sel, { r: clamp(s.r - 15, -180, 180) })}>↺</button>
          <button type="button" aria-label="Turn right" onClick={() => put(sel, { r: clamp(s.r + 15, -180, 180) })}>↻</button>
          <button type="button" onClick={() => remove(sel)}>Remove</button>
        </div>
      )}
      <span className="f">Add some stickers to your cassette</span>
      <div className="stk">
        {STICKERS.map((v) => <button key={v} type="button" aria-label={`Add sticker: ${STICKER_NAMES[v]}`} title={STICKER_NAMES[v]} disabled={full} onClick={() => add({ k: 's', v })}><img src={stickerSrc(v)} alt="" /></button>)}
      </div>
      <label className="f" htmlFor="deck-words">Write on the cassette</label>
      <div className="addw">
        <input id="deck-words" type="text" maxLength={30} value={text} placeholder="a few words…" onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (text.trim()) { add({ k: 't', v: text.trim() }); setText(''); } } }} />
        <button type="button" className="btn ghost" disabled={!text.trim() || full} onClick={() => { add({ k: 't', v: text.trim() }); setText(''); }}>Add</button>
      </div>
      <span className="hint">{full ? 'That’s the most a cassette can hold (24).' : 'Drag anything to move it. Tap it to resize, turn or remove.'}</span>
    </div>
  );
}
