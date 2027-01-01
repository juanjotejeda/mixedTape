import { useState, type FormEvent } from 'react';
import { Ic } from '../home/Shell';

/** The second quick way to reach us that German law asks for next to an email address (§ 5 DDG). Lands in the admin's Inbox. */
export function ContactForm() {
  const [d, setD] = useState({ name: '', email: '', text: '' });
  const [state, setState] = useState<'' | 'sending' | 'sent'>(''), [err, setErr] = useState('');
  const set = (k: keyof typeof d) => (e: { target: { value: string } }) => setD({ ...d, [k]: e.target.value });
  const send = async (e: FormEvent) => {
    e.preventDefault(); setState('sending'); setErr('');
    const r = await fetch('/api/contact', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(d) }).catch(() => null);
    if (r?.ok) return setState('sent');
    setState('');
    setErr(r?.status === 429 ? 'That’s a lot of messages. Try again in an hour, or send us an email.' : r?.status === 400 ? (await r.json().catch(() => null))?.error ?? 'Check what you wrote.' : 'That didn’t go through. Try again, or send us an email.');
  };
  if (state === 'sent') return <p className="info-lead" role="status">Thank you. We got your message and will answer to {d.email}.</p>;
  return <form className="info-form" onSubmit={send}>
    <label className="f">Your name (optional)<input maxLength={60} autoComplete="name" value={d.name} onChange={set('name')} /></label>
    <label className="f">Your email, so we can answer<input type="email" required maxLength={254} autoComplete="email" value={d.email} onChange={set('email')} /></label>
    <label className="f">Your message<textarea required maxLength={4000} rows={6} value={d.text} onChange={set('text')} /></label>
    {err && <p className="err" role="alert">{err}</p>}
    <button className="pill" disabled={state === 'sending'}>Send message<span><Ic n="go" s={18} /></span></button>
    <p className="small">We use this only to answer you. See our <a href="/privacy">privacy policy</a>.</p>
  </form>;
}
