import { useState, type FormEvent } from 'react';
import type { DecorItem } from '@mixedtape/shared';
import type { Track } from './audius';
import { Cassette } from './Case';
import { Deck } from '../tape/Deck';
import { toBase64, type VoiceTake } from '../tape/Voice';

/** Steps 3 (customize) and 4 (note & send), then the link, in the opened song's dark view.
 *  `panel` takes the deck's place; `button` and `links` go under the case (desktop) or under the steps (phone). */
export function useFinish(t: Track, label: string, take: VoiceTake | null, step: number, go: (n: number) => void, onDone: () => void) {
  const [d, setD] = useState({ words: '', note: '', decor: [] as DecorItem[], fromName: '', toName: '', ageConfirmed: false });
  const [id, setId] = useState('');
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const link = `${location.origin}/t/${id}`;
  const set = (k: 'note' | 'fromName' | 'toName') => (e: { target: { value: string } }) => setD({ ...d, [k]: e.target.value });

  async function send(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setErr('');
    const r = await fetch('/api/tapes', { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ trackId: t.id, sleeve: 'kraft', shell: 'cover', ...d, label: label || 'white', voice: take ? { data: await toBase64(take.blob), secs: take.secs } : undefined }) }).catch(() => null);
    const body = await r?.json().catch(() => null);
    setBusy(false);
    if (r?.ok && body?.id) { setId(body.id); go(5); return; }
    setErr(r?.status === 429 ? 'You’ve made a lot of tapes. Try again in an hour.' : body?.error || 'Couldn’t save your tape. Check your connection and try again.');
  }
  const copy = async () => { await navigator.clipboard.writeText(link).catch(() => {}); setCopied(true); };

  const first = { maxLength: 30, pattern: '[^\\s]+', title: 'First name only, no last name', required: true, autoComplete: 'off' };
  const panel = step === 3 ? (
    <Deck shell="cover" art={t.art} name={d.words} onName={(words) => setD({ ...d, words })} labelColour={label} decor={d.decor} onChange={(decor) => setD({ ...d, decor })} />
  ) : step === 4 ? (
    <form id="tape-form" className="note-form" onSubmit={send} autoComplete="off">
      <div className="row">
        <label className="f">From<input name="fromName" {...first} placeholder="Your first name" value={d.fromName} onChange={set('fromName')} /></label>
        <label className="f">To<input name="toName" {...first} placeholder="Their first name" value={d.toName} onChange={set('toName')} /></label>
      </div>
      <label className="f">Write something (optional)<textarea name="note" rows={3} maxLength={2000} value={d.note} onChange={set('note')} placeholder={`Hi ${d.toName || 'there'},`} /></label>
      <label className="check"><input type="checkbox" required checked={d.ageConfirmed} onChange={(e) => setD({ ...d, ageConfirmed: e.target.checked })} /> I’m 16 or older.</label>
      <p className="fine">We keep the song, your cassette, your note{take ? ', your voice message (for 60 days)' : ''} and the two first names so the link works. No emails, no accounts. <a href="/privacy" target="_blank" rel="noopener">Privacy</a></p>
      {err && <p className="err" role="alert">{err}</p>}
    </form>
  ) : (
    <div className="ready">
      <div className="done-cass"><Cassette shell="cover" art={t.art} words={d.words || t.title} decor={d.decor} label={label} solo /></div>
      <h2>Your tape for {d.toName} is ready</h2>
      <input className="link-in" readOnly value={link} aria-label="Link to your tape" onFocus={(e) => e.currentTarget.select()} />
    </div>
  );
  const button = step === 3 ? <button type="button" className="btn solid send under-case" onClick={() => go(4)}>Write a note →</button>
    : step === 4 ? <button type="submit" form="tape-form" className="btn solid send under-case" disabled={busy}>{busy ? 'Wrapping…' : 'Get the link →'}</button>
    : copied ? <button type="button" className="btn solid send under-case" onClick={onDone}>Send another one</button>
    : <button type="button" className="btn solid send under-case" onClick={copy}>Copy link</button>;
  const links = (
    <div className="rec-links">
      {step < 5 ? <button type="button" className="lnk" onClick={() => go(step - 1)}>← Back</button>
        : copied ? <span>Copied! Paste it in your favorite messaging app. {d.toName} is going to love it.</span>
        : <span className="dim">Anyone with the link can play the tape.</span>}
    </div>
  );
  return { panel, button, links };
}
