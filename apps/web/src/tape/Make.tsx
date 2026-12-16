import { useState, type FormEvent } from 'react';
import { SHELLS } from '../pile/looks';
import { LABELS, type DecorItem } from '@mixedtape/shared';
import { Credits, lookOfTape, Missing, Preview, usePageColour, usePlayer, useShellColour, useTrack } from './common';
import { Deck } from './Deck';
import { labelFor, useCoverPalette } from '../pile/palette';
import { Steps } from './Steps';
import { takeOver, toBase64, VoiceRecorder, type VoiceTake } from './Voice';

// ponytail: colour pickers hidden while the user looks at the page without them; true brings them back.
const SHOW_COLOURS = false;

export function MakePage() {
  const trackId = new URLSearchParams(location.search).get('track');
  const t = useTrack(trackId);
  if (t === undefined) return <section className="wrap"><p className="lede">Getting your song from Audius…</p></section>;
  if (!t) return <Missing what="That song isn’t available" />;
  return <MakeForm key={t.id} trackId={t.id} />;
}

function MakeForm({ trackId }: { trackId: string }) {
  const t = useTrack(trackId)!;
  const q = new URLSearchParams(location.search); // "Send one back" arrives with the names swapped
  const replyTo = q.get('reply') ?? undefined;
  const [d, setD] = useState({
    sleeve: 'kraft', // the case is always grey now; the field stays so the saved-tape format doesn't change
    shell: 'cover', // the colours the cassette had in the pile
    words: '', note: '', decor: [] as DecorItem[], label: '', fromName: q.get('from') ?? '', toName: q.get('to') ?? '', ageConfirmed: false,
  });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [voice, setVoice] = useState<VoiceTake | null>(takeOver); // recorded on the deck (step 2), if it was
  // The steps from the board: 1 pick the song (the pile), 2 record, 3 customize, 4 note and send.
  const [step, setStep] = useState(q.get('step') === '3' ? 3 : 2); // the deck did step 2: start at 3
  // Until one is picked, the label takes a light colour in the cover's family (so is the page).
  // The pile hands over the colour it already worked out (?label=); else it's read from the cover here.
  // Until it's known, the page keeps the home grey, so it never flashes another colour first.
  const pal = useCoverPalette(t.art), given = q.get('label');
  const auto = given && given in LABELS ? given : pal ? labelFor(pal) : '';
  const label = d.label || auto;
  useShellColour(d.shell, t.art, label);
  usePageColour(label || null);
  const go = (n: number) => { setStep(n); scrollTo({ top: 0, behavior: 'smooth' }); };
  const player = usePlayer(t.id);
  const set = (k: keyof typeof d) => (e: { target: { value: string; checked?: boolean; type?: string } }) =>
    setD({ ...d, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (step < 4) { go(step + 1); return; } // Enter in an earlier step moves on, it doesn't send
    setBusy(true); setErr('');
    const r = await fetch('/api/tapes', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ trackId: t.id, ...d, label: label || 'white', replyTo, voice: voice ? { data: await toBase64(voice.blob), secs: voice.secs } : undefined }) }).catch(() => null);
    const body = await r?.json().catch(() => null);
    if (r?.ok && body?.id) { player.stop(); location.assign(`/sent?id=${encodeURIComponent(body.id)}`); return; }
    setBusy(false);
    setErr(r?.status === 429 ? 'You’ve made a lot of tapes. Try again in an hour.' : body?.error || 'Couldn’t save your tape. Check your connection and try again.');
  }

  const cover = useCoverPalette(t.art);
  const swatches = (
    <div className="sws">
      <label className="sw">
        <input type="radio" name="shell" value="cover" checked={d.shell === 'cover'} onChange={set('shell')} />
        <span style={{ background: cover ? `linear-gradient(${cover[0]} 0 55%, ${cover[2]} 55% 75%, ${cover[0]} 75%)` : '#ccc' }} />From the cover
      </label>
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
      <div className="steps-top"><Steps /></div>
      <div className="make-grid">
        <div className="pv">
          <Preview t={t} look={lookOfTape({ ...d, label }, t.title)} spin={player.sounding} />
          <button type="button" className="btn ghost listen" onClick={player.toggle}>{player.playing ? '■ Stop' : '▶ Listen'}</button>
          <Credits t={t} />
          <a className="back" href="/">← Back to the pile</a>
        </div>
        <form onSubmit={submit} autoComplete="off">
          {step === 2 && (
            <fieldset className="voice"><legend>Record a message on the tape</legend>
              <span className="hint">Record a message of up to a minute that plays at the start of the tape, right before the song.</span>
              <VoiceRecorder take={voice} onTake={setVoice}
                skip={<button type="button" className="btn solid" onClick={() => go(3)}>Skip →</button>} />
              {voice && (
                <div className="actions">
                  <button type="button" className="btn solid" onClick={() => go(3)}>Next →</button>
                </div>
              )}
            </fieldset>
          )}
          {step === 3 && (
            <fieldset className="cz"><legend>Customize the look of your tape</legend>
              <Deck shell={d.shell} art={t.art} name={d.words} onName={(words) => setD({ ...d, words })} labelColour={label} decor={d.decor} onChange={(decor) => setD({ ...d, decor })}>
                {SHOW_COLOURS && <>
                <span className="f">Tape colour</span>{swatches}
                <span className="f">Label colour</span>
                <div className="sws">
                  {Object.entries(LABELS).map(([id, [name, colour]]) => (
                    <label key={id} className="sw">
                      <input type="radio" name="label" value={id} checked={label === id} onChange={set('label')} />
                      <span style={{ background: colour }} />{name}
                    </label>
                  ))}
                </div>
                </>}
              </Deck>
              <div className="actions">
                <button type="button" className="btn ghost" onClick={() => go(2)}>← Back</button>
                <button type="button" className="btn solid" onClick={() => go(4)}>Next →</button>
              </div>
            </fieldset>
          )}
          {step === 4 && (
            <fieldset className="send"><legend>Write a note &amp; send</legend>
              <div className="row">
                <label className="f">From<input name="fromName" {...first} placeholder="Your first name" value={d.fromName} onChange={set('fromName')} /></label>
                <label className="f">To<input name="toName" {...first} placeholder="Their first name" value={d.toName} onChange={set('toName')} /></label>
              </div>
              <label className="f">Write something to your friend (optional)<textarea name="note" className="paper" maxLength={2000} value={d.note} onChange={set('note')}
                placeholder={`Hi ${d.toName || 'there'},`} />
                <span className="hint">{2000 - d.note.length} characters left</span></label>
              <label className="check"><input type="checkbox" required checked={d.ageConfirmed} onChange={set('ageConfirmed')} /> I’m 16 or older.</label>
              <p className="fine">We keep the song, your cassette, your note{voice ? ', your voice message (for 60 days)' : ''} and the two first names so the link works. No emails, no accounts. <a href="/privacy">Privacy</a></p>
              {err && <p className="err" role="alert">{err}</p>}
              <div className="actions">
                <button type="button" className="btn ghost" onClick={() => go(3)}>← Back</button>
                <button type="submit" className="btn solid" disabled={busy}>{busy ? 'Wrapping…' : 'Go to copy the Link →'}</button>
              </div>
            </fieldset>
          )}
        </form>
      </div>
    </section>
  );
}
