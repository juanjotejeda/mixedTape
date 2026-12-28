import { useRef, useState, type FormEvent } from 'react';
import { CLEAR, NOTE_MAX, type DecorItem, type ShellColors } from '@mixedtape/shared';
import { copyText } from '../copy';
import { rememberTape, sentTapes } from '../sentTapes';
import type { Track } from './audius';
import { Cassette, photoHue } from './Case';
import { Deck } from '../tape/Deck';
import { toBase64, type VoiceTake } from '../tape/Voice';

/** The tape being answered, with its names already swapped. */
export type Reply = { id: string; to: string; from: string };

/** Steps 3 (customize) and 4 (note & send), then the link, in the opened song's dark view.
 *  `panel` takes the deck's place; `button` and `links` go under the case (desktop) or under the steps (phone). */
export function useFinish(t: Track, label: string, pal: ShellColors | undefined, take: VoiceTake | null, step: number, go: (n: number) => void, onDone: () => void, base?: number, reply?: Reply | null, onSent?: () => void) {
  const [own, setD] = useState({ words: '', note: '', decor: [] as DecorItem[], fromName: null as string | null, toName: null as string | null, ageConfirmed: false });
  // Until they're typed: answering a tape swaps its names; else "From" is the name used last time in this browser.
  const d = { ...own, fromName: own.fromName ?? reply?.from ?? sentTapes()[0]?.from ?? '', toName: own.toName ?? reply?.to ?? '' };
  const phone = matchMedia('(max-width:600px)').matches;
  const [hue, setHue] = useState<number | null>(null); // null: the cover's colour, until the slider moves
  const [clear, setClear] = useState(CLEAR); // how see-through the plastic is
  const [sticker, setSticker] = useState(true); // the printed label
  const [id, setId] = useState('');
  const [copied, setCopied] = useState(false);
  const [refused, setRefused] = useState(false); // the browser wouldn't copy
  const box = useRef<HTMLTextAreaElement>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const link = `${location.origin}/t/${id}`;
  const [msg, setMsg] = useState<string | null>(null); // null: the ready-made message, until it's edited
  const text = msg ?? `Hey ${d.toName}, I’m sending you this tape. Check it out: ${link}`;
  const withLink = text.includes(link) ? text : `${text.trim()} ${link}`; // the link always goes along
  const set = (k: 'words' | 'note' | 'fromName' | 'toName') => (e: { target: { value: string } }) => setD({ ...d, [k]: e.target.value });

  async function send(e: FormEvent) {
    e.preventDefault();
    // No browser pop-up for a missing field: the red outline shows it, and the first one gets the cursor.
    const f = e.currentTarget as HTMLFormElement;
    if (!f.checkValidity()) { f.classList.add('tried'); (f.querySelector(':invalid') as HTMLElement | null)?.focus(); return; }
    setBusy(true); setErr('');
    const r = await fetch('/api/tapes', { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ trackId: t.id, sleeve: 'kraft', shell: 'cover', ...d, label: label || 'white', hue: hue ?? base ?? photoHue(t.art), clear, sticker, replyTo: reply?.id, voice: take ? { data: await toBase64(take.blob), secs: take.secs } : undefined }) }).catch(() => null);
    const body = await r?.json().catch(() => null);
    setBusy(false);
    if (r?.ok && body?.id) {
      setD(d); // the names stay on the page once the reply is over
      rememberTape({ id: body.id, to: d.toName, from: d.fromName, at: Date.now() });
      setId(body.id); setMsg(null); setCopied(false); setRefused(false); onSent?.(); go(5); return;
    }
    setErr(r?.status === 429 ? 'You’ve made a lot of tapes. Try again in an hour.' : body?.error || 'Couldn’t save your tape. Check your connection and try again.');
  }
  const copy = async () => { const ok = await copyText(withLink); setCopied(ok); setRefused(!ok); if (!ok) box.current?.select(); };
  // The phone's own share sheet (messaging apps); a browser without one copies the link instead.
  const share = () => (navigator.share ? navigator.share({ text: withLink }).then(() => setCopied(true), () => {}) : copy());

  const first = { maxLength: 30, pattern: '[^\\s]+', title: 'First name only, no last name', required: true, autoComplete: 'off' };
  const panel = step === 3 ? (
    <Deck shell="cover" art={t.art} colours={pal} hue={hue ?? base ?? photoHue(t.art)} onHue={setHue} clear={clear} onClear={setClear} sticker={sticker} onSticker={setSticker} words={d.words || t.title} photo labelColour={label} decor={d.decor} onChange={(decor) => setD({ ...d, decor })} />
  ) : step === 4 ? (
    <form id="tape-form" className="note-form" onSubmit={send} autoComplete="off" noValidate>
      <label className="f">Name your tape<input name="words" type="text" maxLength={30} autoComplete="off" placeholder={t.title.slice(0, 30)} value={d.words} onChange={set('words')} /></label>
      <div className="row">
        <label className="f">From<input name="fromName" {...first} placeholder="Your first name" value={d.fromName} onChange={set('fromName')} /></label>
        <label className="f">To<input name="toName" {...first} placeholder="Their first name" value={d.toName} onChange={set('toName')} /></label>
      </div>
      <label className="f">Write something (optional)<textarea name="note" rows={3} maxLength={NOTE_MAX} value={d.note} onChange={set('note')} placeholder={`Hi ${d.toName || 'there'},`} /><span className="count">{d.note.length} / {NOTE_MAX}</span></label>
      <label className="check"><input type="checkbox" required checked={d.ageConfirmed} onChange={(e) => setD({ ...d, ageConfirmed: e.target.checked })} /> I’m 16 or older.</label>
      <p className="fine">We keep the song, your cassette, your note{take ? ', your voice message (for 60 days)' : ''} and the two first names so the link works. No emails, no accounts. <a href="/privacy" target="_blank" rel="noopener">Privacy</a></p>
      {err && <p className="err" role="alert">{err}</p>}
    </form>
  ) : (
    <div className="ready">
      <div className="done-cass"><Cassette shell="cover" art={t.art} colours={pal} hue={hue ?? base} clear={clear} sticker={sticker} words={d.words || t.title} decor={d.decor} label={label} solo photo /></div>
      <h2>Your tape for {d.toName} is ready</h2>
      <div className="link-row">
        <textarea ref={box} className="link-in msg-in" rows={4} value={text} aria-label="Message with the link to your tape" onChange={(e) => setMsg(e.target.value)} />
        <button type="button" className="ico" onClick={copy} aria-label="Copy message" title="Copy message">
          <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" /></svg>
        </button>
        <button type="button" className="ico" onClick={share} aria-label="Share link" title="Share">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3M7 8l5-5 5 5M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" /></svg>
        </button>
      </div>
    </div>
  );
  const button = step === 3 ? <button type="button" className="btn solid send under-case" onClick={() => go(4)}>Write a note →</button>
    : step === 4 ? <button type="submit" form="tape-form" className="btn solid send under-case" disabled={busy}>{busy ? 'Wrapping…' : 'Get the link →'}</button>
    : copied ? <button type="button" className="btn solid send under-case" onClick={onDone}>Send another one</button>
    : <button type="button" className="btn solid send under-case" onClick={phone ? share : copy}>{phone ? 'Send it' : 'Copy message'}</button>;
  const links = (
    <div className="rec-links">
      {step < 5 ? <button type="button" className="lnk" onClick={() => go(step - 1)}>← Back</button>
        : <>
          {refused ? <span className="err" role="alert">Your browser blocked copying. The message is selected: copy it from there.</span>
            : copied ? <span role="status">{phone ? 'Done!' : 'Copied! Paste it in your favorite messaging app.'} {d.toName} is going to love it.</span>
            : <span className="dim">Anyone with the link can play the tape.</span>}
          <span className="more">Send with <a className="lnk" href={`https://wa.me/?text=${encodeURIComponent(withLink)}`} target="_blank" rel="noopener">WhatsApp</a> or <a className="lnk" href={`mailto:?subject=${encodeURIComponent(`A tape for ${d.toName}`)}&body=${encodeURIComponent(withLink)}`}>email</a></span>
          <span className="more">See when {d.toName} plays it in <a className="lnk" href="/tapes">Your tapes</a></span>
        </>}
    </div>
  );
  const touched = !!(d.words || d.note || d.decor.length || hue !== null || clear !== CLEAR || !sticker); // something to lose
  return { panel, button, links, touched };
}
