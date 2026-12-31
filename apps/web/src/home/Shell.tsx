// What the home page shares with the pages around it: the icons, the orange button, the menu down the side, who's logged in.
import type { ReactNode } from 'react';
import { useMe } from '../account';
import { usePhone } from '../phone';
import logo from '../logo.svg';
import './home.css';

export const ICONS = {
  home: 'M4 11l8-7 8 7v8.5a.5.5 0 0 1-.5.5H15v-6H9v6H4.5a.5.5 0 0 1-.5-.5z', tape: 'M5 6h14a2 2 0 0 1 2 2v8.500a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2zM6.700 11.500a1.800 1.800 0 1 0 3.600 0a1.800 1.800 0 1 0-3.600 0M13.700 11.500a1.800 1.800 0 1 0 3.600 0a1.800 1.800 0 1 0-3.600 0M8 18.500l1-2.500h6l1 2.500',
  heart: 'M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.3 4.3 4.3 0 0 1 19.5 10c0 5.4-7.500 10-7.500 10z', plus: 'M12 5v14M5 12h14', user: 'M8.200 8.500a3.800 3.800 0 1 0 7.600 0a3.800 3.800 0 1 0-7.600 0M4.500 20c.8-4 3.800-5.800 7.500-5.800s6.700 1.800 7.500 5.800',
  go: 'M7 17L17 7M8.500 7H17v8.500', left: 'M14.500 5l-7 7 7 7', right: 'M9.500 5l7 7-7 7', send: 'M20.500 3.500L10 14M20.500 3.500l-6.500 17-4-6.500-6.500-4z', find: 'M4.500 11a6.500 6.500 0 1 0 13 0a6.500 6.500 0 1 0-13 0M16 16l4.500 4.500',
  globe: 'M3.500 12a8.500 8.500 0 1 0 17 0a8.500 8.500 0 1 0-17 0M3.500 12h17M12 3.500c5 5 5 12 0 17M12 3.500c-5 5-5 12 0 17', cam: 'M8.500 4h7A4.500 4.500 0 0 1 20 8.500v7a4.500 4.500 0 0 1-4.500 4.500h-7A4.500 4.500 0 0 1 4 15.500v-7A4.500 4.500 0 0 1 8.500 4zM8.300 12a3.700 3.700 0 1 0 7.400 0a3.700 3.700 0 1 0-7.400 0',
  check: 'M5 12.5l4.500 4.500L19 7.500',
  tiktok: 'M13 4v11.500a3.500 3.500 0 1 1-3.500-3.500M13 4c.3 2.800 2 4.500 5 4.800', x: 'M5 5l14 14M19 5L5 19',
};
export const Ic = ({ n, s = 22 }: { n: keyof typeof ICONS; s?: number }) => <svg aria-hidden="true" width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={ICONS[n]} /></svg>;
export const Pill = ({ children, ...a }: { children: ReactNode } & React.AnchorHTMLAttributes<HTMLAnchorElement>) => <a className="pill" {...a}>{children}<span><Ic n="go" s={18} /></span></a>;

/** The menu down the side (along the bottom on phones). `at`: where we are. */
export function Rail({ at }: { at?: string }) {
  const phone = usePhone(), me = useMe();
  const all: [keyof typeof ICONS, string, string][] = [['home', 'Home', '/'], ['tape', 'Mixtapes', '/?see=mixtapes'], ['heart', 'What you like', '/?see=likes'],
    ...(phone ? [] : [['plus', 'Make a mixtape', '/songs?make=1'] as [keyof typeof ICONS, string, string]]), ['send', 'Send a song', '/songs?send=1'], ...(phone ? [(me ? ['user', 'Your tapes', '/tapes'] : ['user', 'Log in', '/login']) as [keyof typeof ICONS, string, string]] : [])];
  return <nav aria-label="Main" className="hm-rail"><a href="/" aria-label="mymixtape.fun, home" className="mark"><img src={logo} alt="" /></a>
    {all.map(([n, name, href]) => <a key={n} href={href} aria-label={name} title={name} aria-current={href === at ? 'page' : undefined}><Ic n={n} /></a>)}</nav>;
}
export const Mark = () => <a href="/" className="hm-mlogo" aria-label="mymixtape.fun, home"><img src={logo} alt="" /></a>;

/** Logged in: your tapes and your account, as icons, so a long nickname never matters here. Logged out: Log in, and no tapes. */
export function You() {
  const me = useMe();
  return <span className="hm-me" style={me === undefined ? { visibility: 'hidden' } : undefined}>{me && <a className="hm-you" href="/tapes" aria-label="Your tapes" title="Your tapes"><Ic n="tape" /></a>}
    {me ? <a className="hm-you" href="/account" aria-label="Your account" title="Your account"><Ic n="user" /></a> : <a className="hm-in" href="/login"><Ic n="user" s={18} />Log in</a>}</span>;
}

/** A page around the home page, in the same frame. */
export const Page = ({ at, title, acts, children }: { at?: string; title: string; acts?: ReactNode; children: ReactNode }) => <div className="hm"><div className="hm-page"><Mark /><Rail at={at} />
  <main className="hm-plain"><div className="hm-top"><h1>{title}</h1><div>{acts}<You /></div></div>{children}</main></div></div>;
