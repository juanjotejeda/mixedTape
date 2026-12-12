import { useState, type FormEvent } from 'react';
import { lookOf, shellOf, SHELLS } from '../pile/looks';
import { LABELS, type DecorItem } from '@mixedtape/shared';
import { Credits, lookOfTape, Missing, Preview, usePlayer, useTrack } from './common';
import { Deck } from './Deck';
import { toBase64, VoiceRecorder, type VoiceTake } from './Voice';

export function MakePage() {
  const trackId = new URLSearchParams(location.search).get('track');
  const t = useTrack(trackId);
  if (t === undefined) return <section className="wrap"><p className="lede">Getting your song from Audius…</p></section>;
  if (!t) return <Missing what="That song isn’t available" />;
  return <MakeForm key={t.id} trackId={t.id} />;
}

function MakeForm({ trackId }: { trackId: string }) {
  const t = useTrack(trackId)!;
  const start = lookOf(t);
  const q = new URLSearchParams(location.search); // "Send one back" arrives with the names swapped
  const replyTo = q.get('reply') ?? undefined;
  const [d, setD] = useState({
    sleeve: 'kraft', // the case is always grey now; the field stays so the saved-tape format doesn't change
    shell: start.sh,
    words: '', note: '', decor: [] as DecorItem[], label: 'cream', fromName: q.get('from') ?? '', toName: q.get('to') ?? '', ageConfirmed: false,
  });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [voice, setVoice] = useState<VoiceTake | null>(null);
  // The steps from the board: 1 pick the song (the pile), 2 record, 3 customize, 4 note and send.
  const [step, setStep] = useState(2);
  const go = (n: number) => { setStep(n); scrollTo({ top: 0, behavior: 'smooth' }); };
  const player = usePlayer(t.id);
  const set = (k: keyof typeof d) => (e: { target: { value: string; checked?: boolean; type?: string } }) =>
    setD({ ...d, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (step < 4) { go(step + 1); return; } // Enter in an earlier step moves on, it doesn't send
    setBusy(true); setErr('');
    const r = await fetch('/api/tapes', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ trackId: t.id, ...d, replyTo, voice: voice ? { data: await toBase64(voice.blob), secs: voice.secs } : undefined }) }).catch(() => null);
    const body = await r?.json().catch(() => null);
    if (r?.ok && body?.id) { player.stop(); location.assign(`/sent?id=${encodeURIComponent(body.id)}`); return; }
    setBusy(false);
    setErr(r?.status === 429 ? 'You’ve made a lot of tapes. Try again in an hour.' : body?.error || 'Couldn’t save your tape. Check your connection and try again.');
  }

  const swatches = (
    <div className="sws">
      {SHELLS.map(([id, label, body, , band]) => (
        <label key={id} className="sw">
          <input type="radio" name="shell" value={id} checked={d.shell === id} onChange={set('shell')} />
          <span style={{ background: `linear-gradient(${body} 0 55%, ${band} 55% 75%, ${body} 75%)` }} />{label}
        </label>
      ))}
    </div>
  );
  const first = { maxLength: 30, pattern: '[^\\s]+', title: 'First name only, no last name', required: true, autoComplete: 'off' };

  return (
    <section className="wrap">
      <a className="home" href="/">← Back to the pile</a>
      <div className="make-grid">
        <div className="pv">
          <Preview t={t} look={lookOfTape(d)} spin={player.sounding} />
          <button type="button" className="btn ghost listen" onClick={player.toggle}>{player.playing ? '■ Stop' : '▶ Listen'}</button>
          <Credits t={t} />
        </div>
        <form onSubmit={submit} autoComplete="off">
          <ol className="steps" aria-label="Steps">
            {['Pick a song', 'Record a message', 'Customize the tape', 'Write a note and send'].map((name, i) => (
              <li key={name} className={i + 1 < step ? 'done' : i + 1 === step ? 'now' : ''} aria-current={i + 1 === step ? 'step' : undefined}>
                <span>{i + 1 < step ? '✓' : i + 1}</span>{name}
              </li>
            ))}
          </ol>
          {step === 2 && (
            <fieldset className="voice"><legend>Record a message</legend>
              <span className="hint">Say something to your friend, up to 30 seconds. It plays at the start of the tape, before the song.</span>
              <VoiceRecorder take={voice} onTake={setVoice} />
              <div className="actions">
                <button type="button" className="btn solid" onClick={() => go(3)}>{voice ? 'Next →' : 'Skip →'}</button>
              </div>
            </fieldset>
          )}
          {step === 3 && (
            <fieldset className="cz"><legend>Customize the tape</legend>
              <span className="f">Tape colour</span>{swatches}
              <span className="f">Label colour</span>
              <div className="sws">
                {Object.entries(LABELS).map(([id, [name, colour]]) => (
                  <label key={id} className="sw">
                    <input type="radio" name="label" value={id} checked={d.label === id} onChange={set('label')} />
                    <span style={{ background: colour }} />{name}
                  </label>
                ))}
              </div>
              <label className="f">Name your tape<input name="words" className="hand" type="text" maxLength={30} value={d.words} onChange={set('words')}
                placeholder={d.toName ? `For ${d.toName}` : 'For …'} />
                <span className="hint">Goes on the cassette label. “For {d.toName || 'your friend'}” until you name it.</span></label>
              <Deck shell={shellOf(d.shell)[0]} label={lookOfTape(d).tape} labelColour={d.label} decor={d.decor} onChange={(decor) => setD({ ...d, decor })} />
              <div className="actions">
                <button type="button" className="btn ghost" onClick={() => go(2)}>← Back</button>
                <button type="button" className="btn solid" onClick={() => go(4)}>Next →</button>
              </div>
            </fieldset>
          )}
          {step === 4 && (
            <fieldset className="send"><legend>Write a note and send</legend>
              <label className="f">Write something to your friend<textarea name="note" className="paper" maxLength={2000} required value={d.note} onChange={set('note')}
                placeholder={`Hi ${d.toName || 'there'},`} />
                <span className="hint">{2000 - d.note.length} characters left</span></label>
              <div className="row">
                <label className="f">Your first name<input name="fromName" {...first} value={d.fromName} onChange={set('fromName')} /></label>
                <label className="f">Their first name<input name="toName" {...first} value={d.toName} onChange={set('toName')} /></label>
              </div>
              <label className="check"><input type="checkbox" required checked={d.ageConfirmed} onChange={set('ageConfirmed')} /> I’m 16 or older.</label>
              <p className="fine">We keep the song, your cassette, your note{voice ? ', your voice message (for 90 days)' : ''} and the two first names so the link works. No emails, no accounts. <a href="/privacy">Privacy</a></p>
              {err && <p className="err" role="alert">{err}</p>}
              <div className="actions">
                <button type="button" className="btn ghost" onClick={() => go(3)}>← Back</button>
                <button type="submit" className="btn solid" disabled={busy}>{busy ? 'Wrapping…' : 'Send →'}</button>
              </div>
            </fieldset>
          )}
        </form>
      </div>
    </section>
  );
}
