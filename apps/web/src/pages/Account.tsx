import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { api, firstToken, leave, linkToken, setMe, useMe, type Me } from '../account';
import { Page } from '../home/Shell';

const ARROW = <span><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M7 17L17 7M8.500 7H17v8.500" /></svg></span>;
const Go = ({ busy, children }: { busy: boolean; children: ReactNode }) => <button type="submit" className="pill" disabled={busy}>{children}{ARROW}</button>;
const NICK = { name: 'nickname', type: 'text', maxLength: 30, required: true, pattern: '.*\\S.*', autoComplete: 'off' };

/** Logging in and signing up are the same: a link by email. Opened from that link, one click finishes it; a new email picks a nickname. */
export function LoginPage() {
  const me = useMe(), [token, setToken] = useState(firstToken), [isNew, setNew] = useState(false);
  const [sentTo, setSentTo] = useState(''), [test, setTest] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  useEffect(() => { const f = () => { const t = linkToken(); if (t) { setToken(t); setNew(false); setErr(''); } }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { if (isNew) box.current?.querySelector('input')?.focus(); }, [isNew]);
  const ask = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault(); const email = String(new FormData(e.currentTarget).get('email')); setBusy(true); setErr('');
    const r = await api<{ link?: string }>('POST', '/api/login', { email }); setBusy(false);
    if (!r.ok) return setErr(r.error!);
    setSentTo(email.trim()); setTest(r.data?.link?.split('#')[1] ?? '');
  };
  const open = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault(); const f = new FormData(e.currentTarget); setBusy(true); setErr('');
    const r = await api<{ me?: Me; isNew?: boolean }>('POST', '/api/login/open', { token, ...(isNew && { nickname: f.get('nickname'), ageConfirmed: f.has('age') }) }); setBusy(false);
    if (!r.ok) { setErr(r.error!); if (r.status === 410) { setToken(''); setSentTo(''); setNew(false); } return; }
    if (r.data?.isNew) return setNew(true);
    setMe(r.data!.me!); location.assign('/tapes');
  };
  const say = err && <p className="err" role="alert">{err}</p>;
  if (token) return <Page title={isNew ? 'Pick a nickname' : 'Welcome'}><div className="hm-form" ref={box}><form onSubmit={open}>
    {isNew ? <><p>It’s the only thing others see of you: on the mixtapes you make public or send.</p>
      <label className="f">Your nickname<input {...NICK} /></label>
      <label className="check"><input type="checkbox" name="age" required /> I’m 16 or older.</label>
      <Go busy={busy}>Create my account</Go>
      <p className="small">By creating an account you agree to the <a href="/terms" target="_blank" rel="noopener">terms</a>. We keep your email and nickname, nothing else about you. <a href="/privacy" target="_blank" rel="noopener">Privacy</a></p></>
      : <><p>One more click and you’re in.</p><Go busy={busy}>Log in</Go></>}{say}</form></div></Page>;
  if (sentTo) return <Page title={test ? 'This is the test site' : 'Look in your inbox'}><div className="hm-form">
    {test ? <><p>No emails are sent from here yet. On the real site, {sentTo} would now get an email with this button:</p><button type="button" className="pill" onClick={() => setToken(test)}>Log in{ARROW}</button></>
      : <p>We sent a link to <b>{sentTo}</b>. Open it on this device. It works once, for 30 minutes. Not there? Look in your spam folder.</p>}
    <button type="button" className="see" onClick={() => { setSentTo(''); setTest(''); }}>Use another email</button></div></Page>;
  return <Page title="Log in or sign up"><div className="hm-form">
    {me && <p>You’re logged in as {me.nickname}. <a href="/account">Your account</a></p>}
    <form onSubmit={ask}><p>Type your email and we send you a link to log in. No password. New here? It works the same way, and it’s free.</p>
      <label className="f">Your email<input name="email" type="email" maxLength={254} required autoComplete="email" /></label><Go busy={busy}>Send me the link</Go>{say}</form>
    <h2>What an account does</h2><ul><li>Your tapes in one place, on every computer and phone.</li><li>Mixtapes you haven’t finished are saved, so you can go on later.</li><li>An email when someone plays your tape for the first time.</li></ul>
    <p className="small">You don’t need one to listen, to send a song or to make a mixtape.</p></div></Page>;
}

export function AccountPage() {
  const me = useMe(), [err, setErr] = useState(''), [saved, setSaved] = useState(''), [sure, setSure] = useState(false);
  useEffect(() => { if (me === null) location.replace('/login'); }, [me]);
  if (!me) return <Page title="Your account"><p className="hm-say">Loading…</p></Page>;
  const change = async (p: Partial<Me>, done: string) => { setErr(''); setSaved(''); const r = await api<{ me: Me }>('PATCH', '/api/me', p); if (r.ok) { setMe(r.data!.me); setSaved(done); } else setErr(r.error!); };
  const go = async (how: 'logout' | 'delete') => { const r = await leave(how); if (!r.ok) setErr(r.error!); };
  return <Page at="/account" title="Your account"><div className="hm-form">
    <form onSubmit={(e) => { e.preventDefault(); void change({ nickname: String(new FormData(e.currentTarget).get('nickname')) }, 'Nickname saved.'); }}>
      <label className="f">Your nickname<input {...NICK} defaultValue={me.nickname} key={me.nickname} /></label>
      <p className="small">Everyone sees it on your mixtapes. Tapes you’ve already sent keep the old one.</p>
      <button type="submit" className="soft">Save nickname</button></form>
    <h2>Email</h2><p>{me.email}. Only you and we can see it.</p>
    <label className="check"><input type="checkbox" checked={me.tellPlayed} onChange={(e) => void change({ tellPlayed: e.target.checked }, e.target.checked ? 'We’ll email you.' : 'No more of these emails.')} /> Email me when someone plays my tape for the first time</label>
    <p role="status" className="small">{saved}</p>{err && <p className="err" role="alert">{err}</p>}
    <div className="row"><a className="soft" href="/tapes">Your tapes</a><button type="button" className="soft" onClick={() => void go('logout')}>Log out</button></div>
    <h2>Delete your account</h2><p>This deletes your email, your nickname, your unfinished mixtapes and every tape in your account. The links you sent stop working. It can’t be undone.</p>
    {sure ? <div className="row"><button type="button" className="soft bad" onClick={() => void go('delete')}>Yes, delete everything</button><button type="button" className="soft" onClick={() => setSure(false)}>Keep my account</button></div>
      : <button type="button" className="soft" onClick={() => setSure(true)}>Delete my account</button>}
  </div></Page>;
}
