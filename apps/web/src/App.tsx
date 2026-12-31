import { lazy, Suspense, useEffect } from 'react';
import { PAGES } from '@mixedtape/shared';
import { loadMe } from './account';
import { Break } from './Break';
import { Footer } from './Footer';
import { PilePage } from './pile/Pile';
import { Listen } from './home/Listen';
import { route } from './routes';
import { TapePage } from './tape/Tape';

// The pile and a friend's tape come with the page. Every other page loads when someone opens it.
const LoginPage = lazy(() => import('./pages/Account').then((m) => ({ default: m.LoginPage })));
const AccountPage = lazy(() => import('./pages/Account').then((m) => ({ default: m.AccountPage })));
const AdminPage = lazy(() => import('./admin/Admin').then((m) => ({ default: m.AdminPage })));
const HowPage = lazy(() => import('./pages/How').then((m) => ({ default: m.HowPage })));
const PrivacyPage = lazy(() => import('./pages/Legal').then((m) => ({ default: m.PrivacyPage })));
const TermsPage = lazy(() => import('./pages/Legal').then((m) => ({ default: m.TermsPage })));
const ImprintPage = lazy(() => import('./pages/Legal').then((m) => ({ default: m.ImprintPage })));
const MakePage = lazy(() => import('./tape/Make').then((m) => ({ default: m.MakePage })));
const SentPage = lazy(() => import('./tape/Sent').then((m) => ({ default: m.SentPage })));
const TapesPage = lazy(() => import('./pages/Tapes').then((m) => ({ default: m.TapesPage })));
const WishesPage = lazy(() => import('./pages/Wishes').then((m) => ({ default: m.WishesPage })));

export function App() {
  const page = route(location.pathname);
  useEffect(() => { if (page.name !== '/admin') void loadMe(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (page.name !== 'tape') document.title = PAGES[page.name]?.title ?? `${page.title} · mymixtape.fun`;
  if (page.name === '/' && /[?&](make|reply)=/.test(location.search)) { location.replace(`/songs${location.search}`); return null; } // links from before the home page changed
  if (page.name === '/') return <Break><Listen /></Break>;
  if (page.name === '/songs') return <Break><PilePage /></Break>;
  const body = {
    '/make': <Break><MakePage /></Break>, '/sent': <SentPage />, tape: <TapePage id={page.tapeId!} />, '/admin': <AdminPage />, '/tapes': <TapesPage />, '/login': <LoginPage />, '/account': <AccountPage />,
    '/privacy': <PrivacyPage />, '/terms': <TermsPage />, '/imprint': <ImprintPage />, '/wishes': <WishesPage />, '/how-it-works': <HowPage />,
  }[page.name] ?? <section className="wrap"><h1>{page.title}</h1><p className="lede"><a href="/">Go to the home page</a></p></section>;
  return (
    <>
      <Suspense fallback={<section className="wrap" />}>{body}</Suspense>
      <Footer />
    </>
  );
}
