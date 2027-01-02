import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { api, useMe } from './account';
import { cookieSettings } from './Consent';
import { usePhone } from './phone';
import logo from './logo-white.svg';
import './footer.css';

const COFFEE = 'https://buymeacoffee.com/mymixtape.fun';
/** A quiet thank-you line once a tape is ready. A plain link: nothing loads from there, so no cookies. */
export const Coffee = ({ className }: { className?: string }) => <p className={className}>mymixtape.fun is free. If you like it, <a href={COFFEE} target="_blank" rel="noopener">{'buy\u00a0me\u00a0a\u00a0coffee'}</a>.</p>;

/** News by email: a field for everyone without an account, who then confirms from the email. With an account it's a switch there. */
function News() {
  const me = useMe(), [sent, setSent] = useState(false), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  if (me) return <p className="news-say">{me.news ? 'You get our news by email.' : 'Want news by email?'} <a href="/account">{me.news ? 'Change it' : 'Turn it on in your account'}</a></p>;
  const ask = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault(); setBusy(true); setErr('');
    const r = await api('POST', '/api/news', { email: String(new FormData(e.currentTarget).get('email')).trim() }); setBusy(false);
    if (r.ok) setSent(true); else setErr(r.error!);
  };
  return sent ? <p className="news-say" role="status">Almost done: open the email we just sent you and confirm. Not there? Look in your spam folder.</p> : <form className="news" onSubmit={ask}>
    <label htmlFor="news">Email me news about mymixtape.fun</label>
    <div><input id="news" name="email" type="email" maxLength={254} required autoComplete="email" placeholder="Your email" /><button type="submit" disabled={busy}>Sign up</button></div>
    {err && <p role="alert">{err}</p>}
    <small>Now and then, for ages 16 and up. Stop any time. <a href="/privacy">Privacy</a></small></form>;
}

/** The black footer at the end of every page. `peek`: the page is a full screen of tapes, so only the footer's top edge shows until it's opened. */
export function Footer({ peek, inert }: { peek?: boolean; inert?: boolean }) {
  // Mixtapes are made on computers for now; a phone offers a song instead.
  const me = useMe(), phone = usePhone(), box = useRef<HTMLElement>(null), [up, setUp] = useState(false);
  useEffect(() => {
    if (!peek) return;
    const f = () => setUp(scrollY > 40); addEventListener('scroll', f, { passive: true });
    return () => removeEventListener('scroll', f);
  }, [peek]);
  const col = (name: string, l: [string, string][], extra?: ReactNode) => <nav aria-label={name}><h2>{name}</h2><ul>{l.map(([t, href]) => <li key={t}><a href={href}>{t}</a></li>)}{extra}</ul></nav>;
  return <footer ref={box} className={`foot${peek ? ' peek' : ''}`} inert={inert}>
    {peek && <button type="button" className="more" aria-expanded={up} onClick={() => scrollTo({ top: up ? 0 : document.documentElement.scrollHeight, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })}>
      {up ? 'Back to the tapes' : 'About, help and legal'}<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M5 15l7-7 7 7" /></svg></button>}
    <div className="in">
      <div className="cols"><div className="lead"><a href="/" aria-label="mymixtape.fun, home"><img src={logo} alt="" /></a><p>Make a tape of songs your friends have never heard.</p>
        <a className="pill" href={phone ? '/songs?send=1' : '/songs?make=1'}>{phone ? 'Send a song' : 'Make a mixtape'}<span><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M7 17L17 7M8.500 7H17v8.500" /></svg></span></a><News /></div>
        <div className="lists">{col('Listen', [['Mixtapes', '/?see=mixtapes'], ['Trending Mix Tapes', '/?see=trending'], ['Worth a listen', '/?see=worth'], ['Artists', '/?see=artists']] as [string, string][])}
          {col('Make', [...(phone ? [] : [['Make a mixtape', '/songs?make=1'] as [string, string]]), ['Send one song', '/songs?send=1'], ...(me ? [['Your tapes', '/tapes'], ['Your account', '/account']] : [['Log in', '/login'], ['Create an account', '/signup']]) as [string, string][]])}
          {col('About', [['How it works', '/how-it-works'], ['Free video for your song', '/artists'], ['Wishes', '/wishes'], ['Audius', 'https://audius.co']], <li><a href={COFFEE} target="_blank" rel="noopener">Buy me a coffee</a></li>)}
          {col('Legal', [['Privacy', '/privacy'], ['Terms', '/terms'], ['Imprint (Impressum)', '/imprint']], <li><button type="button" onClick={cookieSettings}>Cookie settings</button></li>)}</div></div>
      <div className="end"><span>Songs and artwork come live from Audius. The music belongs to the artists.</span><span><a href="https://audius.co/legal/api-terms" target="_blank" rel="noopener">Audius API Terms</a><a href="https://audius.co/legal/privacy-policy" target="_blank" rel="noopener">Audius privacy policy</a></span></div>
    </div>
  </footer>;
}
