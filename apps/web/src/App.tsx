import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react';
import { PAGES } from '@mixedtape/shared';
import { loadMe, needAccount, useMe } from './account';
import { PHONE } from './phone';
import { Break } from './Break';
import { Footer } from './Footer';
import { Listen } from './home/Listen';
import { Info } from './home/Info';
import { Pill } from './home/Shell';
import { route } from './routes';
import { TapePage } from './tape/Tape';

// The home page and a friend's tape come with the page. Every other page loads when someone opens it.
const LoginPage = lazy(() => import('./pages/Account').then((m) => ({ default: m.LoginPage })));
const AccountPage = lazy(() => import('./pages/Account').then((m) => ({ default: m.AccountPage })));
const AdminPage = lazy(() => import('./admin/Admin').then((m) => ({ default: m.AdminPage })));
const HowPage = lazy(() => import('./pages/How').then((m) => ({ default: m.HowPage })));
const PrivacyPage = lazy(() => import('./pages/Legal').then((m) => ({ default: m.PrivacyPage })));
const TermsPage = lazy(() => import('./pages/Legal').then((m) => ({ default: m.TermsPage })));
const ImprintPage = lazy(() => import('./pages/Legal').then((m) => ({ default: m.ImprintPage })));
const MakeTape = lazy(() => import('./home/MakeTape').then((m) => ({ default: m.MakeTape })));
const TapesPage = lazy(() => import('./pages/Tapes').then((m) => ({ default: m.TapesPage })));
const WishesPage = lazy(() => import('./pages/Wishes').then((m) => ({ default: m.WishesPage })));

/** Making a mixtape needs an account (docs/prd); picking and sending one song doesn't. */
function Maker({ children }: { children: ReactNode }) {
  const me = useMe(), [making] = useState(() => /[?&](make|edit|tape)=/.test(location.search)), [phone] = useState(() => matchMedia(PHONE).matches), out = making && me === null;
  useEffect(() => { if (making && phone) location.replace('/tapes'); else if (out) needAccount(`/songs${location.search}`); }, [out]); // eslint-disable-line react-hooks/exhaustive-deps
  return !making ? children : phone ? null : me ? <Suspense><MakeTape /></Suspense> : null;
}

export function App() {
  const page = route(location.pathname);
  useEffect(() => { if (page.name !== '/admin') void loadMe(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (page.name !== 'tape') document.title = PAGES[page.name]?.title ?? `${page.title} · mymixtape.fun`;
  if (page.name === '/' && /[?&](make|reply)=/.test(location.search)) { location.replace(`/songs${location.search}`); return null; } // links from before the home page changed
  if (page.name === '/') return <Break><Listen /></Break>;
  if (page.name === '/songs') return <Break><Maker><Listen /></Maker></Break>;
  if (/^\/(make|sent)\/?$/.test(location.pathname)) { location.replace('/songs?send=1'); return null; } // pages that are gone
  const body = {
    tape: <TapePage id={page.tapeId!} />, '/admin': <AdminPage />, '/tapes': <TapesPage />, '/login': <LoginPage />, '/signup': <LoginPage create />, '/account': <AccountPage />,
    '/privacy': <PrivacyPage />, '/terms': <TermsPage />, '/imprint': <ImprintPage />, '/wishes': <WishesPage />, '/how-it-works': <HowPage />,
  }[page.name] ?? <Info title="There’s nothing here" says="Nothing on this one" hue={24}><p className="info-lead">This page doesn’t exist, or it moved.</p><div className="door-acts"><Pill href="/">Go to the homepage</Pill></div></Info>;
  return (
    <>
      <Suspense fallback={<div className="hm" />}>{body}</Suspense>
      <Footer />
    </>
  );
}
