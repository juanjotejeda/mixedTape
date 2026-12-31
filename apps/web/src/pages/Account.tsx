import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { PLAIN } from '@mixedtape/shared';
import { api, firstToken, leave, linkToken, setMe, useMe, type Me } from '../account';
import { Ic, Mark, Rail } from '../home/Shell';
import { Cassette } from '../pile/Case';

const Arrow = () => <span><Ic n="go" s={18} /></span>;
const Go = ({ busy, children }: { busy: boolean; children: ReactNode }) => <button type="submit" className="pill" disabled={busy}>{children}<Arrow /></button>;
const NICK = { name: 'nickname', type: 'text', maxLength: 30, required: true, pattern: '.*\\S.*', autoComplete: 'off' };
const GIVES = [['tape', 'Your tapes on every computer and phone'], ['plus', 'Unfinished mixtapes wait for you'], ['send', 'An email the first time someone plays your tape']] as const;
const Gives = () => <ul className="door-gives">{GIVES.map(([n, text]) => <li key={n}><Ic n={n} />{text}</li>)}</ul>;

/** The frame of these pages: a dark box with a cassette that carries the nickname as it's typed, and beside it what there is to do. */
function Door({ says, by, waiting, account, title, children }: { says: string; by: string; waiting?: boolean; account?: boolean; title: string; children: ReactNode }) {
  return <div className="hm door"><div className="hm-page"><Mark /><Rail />
    <section className={`door-box${waiting ? ' turning' : ''}`} aria-hidden="true">
      <p className="door-says">{says}</p>
      <div className="door-tape"><Cassette shell="cover" words="My first mixtape" by={by.trim() || 'you'} hue={205} dress={{ ...PLAIN, design: 'seventies' }} solo photo /></div>
      {!account && <Gives />}
    </section>
    <main className="door-main"><div className="door-in"><h1>{title}</h1>{children}</div></main></div></div>;
}

/** Logging in and signing up are the same: a link by email. Opened from that link, one click finishes it; a new email picks a nickname. */
export function LoginPage() {
  const me = useMe(), [token, setToken] = useState(firstToken), [isNew, setNew] = useState(false), [nick, setNick] = useState('');
  const [sentTo, setSentTo] = useState(''), [test, setTest] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  useEffect(() => { const f = () => { const t = linkToken(); if (t) { setToken(t); setNew(false); setErr(''); } }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  const box = useRef<HTMLFormElement>(null);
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
  if (token && isNew) return <Door title="Pick a nickname" says={`Hello, ${nick.trim() || 'you'}`} by={nick}><form onSubmit={open} ref={box}>
    <p>It goes on your cassettes. It’s the only thing others see of you.</p>
    <label className="f">Your nickname<input {...NICK} value={nick} onChange={(e) => setNick(e.target.value)} /></label>
    <label className="check"><input type="checkbox" name="age" required /> I’m 16 or older.</label>
    <Go busy={busy}>Create my account</Go>{say}
    <p className="small">By creating an account you agree to the <a href="/terms" target="_blank" rel="noopener">terms</a>. We keep your email and nickname, nothing else about you. <a href="/privacy" target="_blank" rel="noopener">Privacy</a></p></form></Door>;
  if (token) return <Door title="Welcome" says="Ready to play" by=""><form onSubmit={open} ref={box}><p>One more click and you’re in.</p><Go busy={busy}>Log in</Go>{say}</form></Door>;
  if (sentTo) return <Door title="Look in your inbox" says="Your link is on its way" by="" waiting={!test}>
    <p>We sent a link to <b>{sentTo}</b>. Open it on this device. It works once, for 30 minutes.</p>
    {test ? <div className="door-note"><p>This is the test site, so no email was sent. Use this button instead of the one in the email.</p><button type="button" className="pill" onClick={() => setToken(test)}>Log in<Arrow /></button></div>
      : <p className="small">Not there? Look in your spam folder.</p>}
    <button type="button" className="see" onClick={() => { setSentTo(''); setTest(''); }}>Use another email</button></Door>;
  return <Door title="Log in or sign up" says="Put your name on a tape" by="">
    <form onSubmit={ask}>
      <p>{me ? <>You’re logged in as {me.nickname}. <a href="/account">Go to your account</a></> : 'We email you a link. No password, and it’s free.'}</p>
      <label className="f">Your email<input name="email" type="email" maxLength={254} required autoComplete="email" placeholder="name@example.com" /></label><Go busy={busy}>Send me the link</Go>{say}
      <p className="small">You don’t need an account to listen, to send a song or to make a mixtape.</p></form><Gives /></Door>;
}

export function AccountPage() {
  const me = useMe(), [nick, setNick] = useState<string>(), [err, setErr] = useState(''), [saved, setSaved] = useState(''), [sure, setSure] = useState(false);
  useEffect(() => { if (me === null) location.replace('/login'); }, [me]);
  if (!me) return <Door account title="Your account" says="Loading" by=""><p>Loading…</p></Door>;
  const change = async (p: Partial<Me>, done: string) => { setErr(''); setSaved(''); const r = await api<{ me: Me }>('PATCH', '/api/me', p); if (r.ok) { setMe(r.data!.me); setNick(undefined); setSaved(done); } else setErr(r.error!); };
  const go = async (how: 'logout' | 'delete') => { const r = await leave(how); if (!r.ok) setErr(r.error!); };
  const now = nick ?? me.nickname;
  return <Door account title="Your account" says={`Hello, ${now.trim() || 'you'}`} by={now}>
    <div className="door-rows">
      <form onSubmit={(e) => { e.preventDefault(); void change({ nickname: now }, 'Nickname saved.'); }}>
        <label className="f">Your nickname<span className="door-line"><input {...NICK} value={now} onChange={(e) => { setNick(e.target.value); setSaved(''); }} /><button type="submit" className="soft" disabled={now.trim() === me.nickname}>Save</button></span></label>
        <p className="small">Everyone sees it on your mixtapes. Tapes you’ve already sent keep the old one.</p><p role="status" className="door-ok">{saved}</p></form>
      <div><h2>Email</h2><p className="door-mail">{me.email}</p><p className="small">Only you and we can see it.</p></div>
      <label className="door-switch"><span><b>Tell me when my tape is played</b><span className="small">One email, the first time someone plays it.</span></span>
        <input type="checkbox" role="switch" checked={me.tellPlayed} onChange={(e) => void change({ tellPlayed: e.target.checked }, '')} /></label>
      <div className="door-acts"><a className="soft" href="/tapes">Your tapes</a><button type="button" className="soft" onClick={() => void go('logout')}>Log out</button></div>
      <div><h2>Delete your account</h2><p className="small">Your email, your nickname, your unfinished mixtapes and every tape in your account go. The links you sent stop working. It can’t be undone.</p>
        {sure ? <div className="door-acts"><button type="button" className="soft bad" onClick={() => void go('delete')}>Yes, delete everything</button><button type="button" className="soft" onClick={() => setSure(false)}>Keep my account</button></div>
          : <button type="button" className="see" onClick={() => setSure(true)}>Delete my account</button>}</div>
    </div>
    {err && <p className="err" role="alert">{err}</p>}
  </Door>;
}
