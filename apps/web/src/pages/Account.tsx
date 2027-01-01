import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { NEWS, PLAIN } from '@mixedtape/shared';
import { api, arrived, firstToken, leave, linkToken, newsToken, setMe, signedNews, signedUp, signingUp, useMe, type Me } from '../account';
import { Coffee } from '../Footer';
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

/** Log in: an email, and a link opens the account. Sign up (`create`): the nickname too. Opened from the link, one click finishes both. */
export function LoginPage({ create = false }: { create?: boolean }) {
  const me = useMe(), [token, setToken] = useState(firstToken), [isNew, setNew] = useState(false), [nick, setNick] = useState(signedUp), [news, setNews] = useState(signedNews);
  const [sentTo, setSentTo] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false), toMix = location.search === '?mix=1';
  useEffect(() => { const f = () => { const t = linkToken(); if (t) { setToken(t); setNew(false); setErr(''); } }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  useEffect(() => { if (me) { arrived(); location.replace('/'); } }, [me]);
  const box = useRef<HTMLFormElement>(null);
  useEffect(() => { if (isNew) box.current?.querySelector('input')?.focus(); }, [isNew]);
  const enter = async (t: string, nickname: string) => {
    const r = await api<{ me?: Me; isNew?: boolean }>('POST', '/api/login/open', { token: t, ...(nickname && { nickname, ageConfirmed: true }), ...(news && { news }) }); setBusy(false);
    if (!r.ok) { setErr(r.error!); if (r.status === 410) { setToken(''); setSentTo(''); setNew(false); } return; }
    if (r.data?.isNew) { setToken(t); return setNew(true); }
    setMe(r.data!.me!);
  };
  const ask = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault(); const email = String(new FormData(e.currentTarget).get('email')).trim(), name = create ? nick.trim() : ''; setBusy(true); setErr('');
    const r = await api<{ link?: string }>('POST', '/api/login', { email });
    if (!r.ok) { setBusy(false); return setErr(r.error!); }
    if (name) signingUp(name, news);
    const t = r.data?.link?.split('#')[1]; // only the test site answers with the link: straight in
    if (t) return enter(t, name);
    setBusy(false); setSentTo(email);
  };
  const open = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); setBusy(true); setErr(''); void enter(token, isNew ? nick.trim() : signedUp()); };
  const say = err && <p className="err" role="alert">{err}</p>;
  const nickField = <label className="f">Your nickname<input {...NICK} value={nick} onChange={(e) => setNick(e.target.value)} /></label>;
  const age = <label className="check"><input type="checkbox" name="age" required /> I’m 16 or older.</label>;
  const newsField = <label className="check"><input type="checkbox" checked={news} onChange={(e) => setNews(e.target.checked)} /> {NEWS} (optional)</label>;
  const terms = <p className="small">By creating an account you agree to the <a href="/terms" target="_blank" rel="noopener">terms</a>. We keep your email and nickname, nothing else about you. <a href="/privacy" target="_blank" rel="noopener">Privacy</a></p>;
  if (token && isNew) return <Door title="Pick a nickname" says={`Hello, ${nick.trim() || 'you'}`} by={nick}><form onSubmit={open} ref={box}>
    <p>This email has no account yet. Pick a nickname to create one. It goes on your cassettes.</p>{nickField}{age}{newsField}<Go busy={busy}>Create my account</Go>{say}{terms}</form></Door>;
  if (token) return <Door title={signedUp() ? 'Almost there' : 'Welcome back'} says="Ready to play" by={signedUp()}><form onSubmit={open} ref={box}><p>One more click and you’re in.{news && ' You also said yes to news about mymixtape.fun by email: this click confirms it. You can turn it off under “Your account”.'}</p><Go busy={busy}>{signedUp() ? 'Create my account' : 'Log in'}</Go>{say}</form></Door>;
  if (sentTo) return <Door title="Look in your inbox" says="Your link is on its way" by={create ? nick : ''} waiting>
    <p>We sent a link to <b>{sentTo}</b>. Open it on this device. It works once, for 30 minutes.</p><p className="small">Not there? Look in your spam folder.</p>
    <button type="button" className="see" onClick={() => setSentTo('')}>Use another email</button></Door>;
  const email = <label className="f">Your email<input name="email" type="email" maxLength={254} required autoComplete="email" placeholder="name@example.com" /></label>;
  if (create) return <Door title="Create your account" says={nick.trim() ? `Hello, ${nick.trim()}` : 'Put your name on a tape'} by={nick}>
    <form onSubmit={ask}><p>{toMix ? 'You need a free account to make a mixtape. It takes an email and a nickname.' : 'It’s free. All it takes is an email and a nickname.'}</p>
      {nickField}{email}{age}{newsField}<Go busy={busy}>Create my account</Go>{say}{terms}</form><p className="door-other">Already have an account? <a href="/login">Log in</a></p><Gives /></Door>;
  return <Door title="Log in" says="Welcome back" by="">
    <form onSubmit={ask}><p>We email you a link that logs you in. No password to remember.</p>{email}<Go busy={busy}>Log in</Go>{say}</form><p className="door-other">New here? <a href="/signup">Create a free account</a></p></Door>;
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
      <label className="door-switch"><span><b>{NEWS}</b><span className="small">Now and then. Turn it off whenever you like.</span></span>
        <input type="checkbox" role="switch" checked={me.news} onChange={(e) => void change({ news: e.target.checked }, '')} /></label>
      <div><h2>Support mymixtape.fun</h2><Coffee className="small" /></div>
      <div className="door-acts"><a className="soft" href="/tapes">Your tapes</a><button type="button" className="soft" onClick={() => void go('logout')}>Log out</button></div>
      <div><h2>Delete your account</h2><p className="small">Your email, your nickname, your unfinished mixtapes and every tape in your account go. The links you sent stop working. It can’t be undone.</p>
        {sure ? <div className="door-acts"><button type="button" className="soft bad" onClick={() => void go('delete')}>Yes, delete everything</button><button type="button" className="soft" onClick={() => setSure(false)}>Keep my account</button></div>
          : <button type="button" className="see" onClick={() => setSure(true)}>Delete my account</button>}</div>
    </div>
    {err && <p className="err" role="alert">{err}</p>}
  </Door>;
}

/** Opened from the email to someone who asked for news in the footer: one click says yes, and the same link says no later. */
export function NewsPage() {
  const [at, setAt] = useState<'ask' | 'on' | 'off'>('ask'), [err, setErr] = useState(newsToken ? '' : 'This link doesn’t work anymore. Ask for a new one at the bottom of any page.'), [busy, setBusy] = useState(false);
  const say = async (on: boolean) => { setBusy(true); setErr(''); const r = await api('POST', '/api/news/confirm', { token: newsToken, on }); setBusy(false); if (r.ok) setAt(on ? 'on' : 'off'); else setErr(r.error!); };
  return <Door account title={at === 'on' ? 'You’re on the list' : at === 'off' ? 'No more news' : 'News by email'} says={at === 'on' ? 'Thank you' : 'mymixtape.fun'} by="">
    {at === 'off' ? <p>We won’t send you any news, and your address is deleted.</p> : at === 'on' ? <p>We’ll email you news about mymixtape.fun now and then. To stop, open the link in our email again.</p>
      : newsToken && <form onSubmit={(e) => { e.preventDefault(); void say(true); }}><p>Do you want news about mymixtape.fun by email, now and then?</p><Go busy={busy}>Yes, send me news</Go></form>}
    {err && <p className="err" role="alert">{err}</p>}
    {newsToken && at !== 'off' && <p className="door-other"><button type="button" className="see" disabled={busy} onClick={() => void say(false)}>{at === 'on' ? 'Turn it off again' : 'No news, delete my address'}</button></p>}</Door>;
}
