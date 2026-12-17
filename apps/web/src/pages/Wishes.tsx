import { useState, type FormEvent } from 'react';

const DEVICES = [['phone', 'Phone'], ['computer', 'Computer'], ['both', 'Both']] as const;

/** Ask people what they'd like next. Saved for the admin, downloadable as CSV. */
export function WishesPage() {
  const [d, setD] = useState({ name: '', wish: '', why: '', device: '' });
  const [state, setState] = useState<'' | 'sending' | 'sent'>('');
  const [err, setErr] = useState('');
  const set = (k: keyof typeof d) => (e: { target: { value: string } }) => setD({ ...d, [k]: e.target.value });

  const send = async (e: FormEvent) => {
    e.preventDefault();
    setState('sending');
    const r = await fetch('/api/wishes', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(d) }).catch(() => null);
    if (r?.ok) return setState('sent');
    setState('');
    setErr(r?.status === 429 ? 'That’s a lot of wishes. Try again in an hour.' : 'That didn’t go through. Try again.');
  };

  if (state === 'sent') return (
    <section className="wrap wishes">
      <h1>Thank you{d.name && `, ${d.name}`}!</h1>
      <p className="lede">We read every wish.</p>
      <div className="actions">
        <a className="btn solid" href="/">Back to the songs</a>
        <button type="button" className="btn ghost" onClick={() => { setD({ ...d, wish: '', why: '' }); setState(''); }}>Send another</button>
      </div>
    </section>
  );

  return (
    <section className="wrap wishes">
      <h1>Wishes</h1>
      <p className="lede">What should mymixtape.fun do next? Tell us, and we’ll try to build it.</p>
      <form onSubmit={send}>
        <label className="f">First name (optional)<input maxLength={30} pattern="[^\s]+" title="First name only, no last name" autoComplete="given-name" value={d.name} onChange={set('name')} /></label>
        <label className="f"><span>Your wish <span className="hint">(Help us develop the new features you’d like to see)</span></span><textarea maxLength={1000} required rows={4} placeholder="I wish I could…" value={d.wish} onChange={set('wish')} /></label>
        <label className="f">Why would it help you? (optional)<textarea maxLength={1000} rows={3} value={d.why} onChange={set('why')} /></label>
        <fieldset className="f pick">
          <legend>Where do you use mymixtape.fun? (optional)</legend>
          {DEVICES.map(([v, l]) => (
            <label key={v}><input type="radio" name="device" value={v} checked={d.device === v} onChange={set('device')} />{l}</label>
          ))}
        </fieldset>
        {err && <p className="err" role="alert">{err}</p>}
        <div className="actions"><button className="btn solid" disabled={state === 'sending'}>Send wish</button></div>
        <p className="credits">We keep only what you write here. See our <a href="/privacy">privacy policy</a>.</p>
      </form>
    </section>
  );
}
