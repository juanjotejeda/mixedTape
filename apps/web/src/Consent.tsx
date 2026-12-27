import { useEffect, useState } from 'react';

// Google Tag Manager (Analytics) loads only after the visitor says yes (GDPR / TDDDG §25).
// The choice stays in this browser; "Cookie settings" in the footer asks again.
const GTM = 'GTM-WPKQZWKL';
const KEY = 'mt-consent';
const saved = () => { try { return localStorage.getItem(KEY); } catch { return null; } };

let loaded = false;
function loadTag() {
  if (loaded) return; loaded = true;
  const w = window as unknown as { dataLayer: unknown[] };
  w.dataLayer = w.dataLayer || [];
  w.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
  const s = document.createElement('script');
  s.async = true; s.src = `https://www.googletagmanager.com/gtm.js?id=${GTM}`;
  document.head.appendChild(s);
}

/** Forget the choice, drop Google's cookies and ask again. */
export function cookieSettings() {
  try { localStorage.removeItem(KEY); } catch { /* blocked: the banner shows anyway */ }
  for (const c of document.cookie.split(';')) {
    const name = c.split('=')[0].trim();
    if (!name.startsWith('_ga') && !name.startsWith('_gid')) continue;
    for (const d of ['', `; domain=${location.hostname}`, `; domain=.${location.hostname.replace(/^www\./, '')}`])
      document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${d}`;
  }
  location.reload();
}

export function Consent() {
  const [ask, setAsk] = useState(() => !saved());
  useEffect(() => { if (saved() === 'yes') loadTag(); }, []);
  const choose = (v: 'yes' | 'no') => {
    try { localStorage.setItem(KEY, v); } catch { /* blocked: ask again next visit */ }
    if (v === 'yes') loadTag();
    setAsk(false);
  };
  // Someone opening a friend's tape sees the tape, not a banner over the note. Nothing loads there without a yes.
  if (!ask || location.pathname.startsWith('/t/')) return null;
  return (
    <div className="consent" role="dialog" aria-label="Cookies">
      <p>May we use Google Analytics cookies to see how people use mymixtape.fun? <a href="/privacy">Privacy policy</a></p>
      <div className="consent-btns">
        <button type="button" className="no" onClick={() => choose('no')}>Decline</button>
        <button type="button" className="yes" onClick={() => choose('yes')}>Accept</button>
      </div>
    </div>
  );
}
