import { PAGES } from '@mixedtape/shared';
import { Break } from './Break';
import { Footer } from './Footer';
import { AdminPage } from './admin/Admin';
import { HowPage } from './pages/How';
import { ImprintPage, PrivacyPage, TermsPage } from './pages/Legal';
import { PilePage } from './pile/Pile';
import { route } from './routes';
import { MakePage } from './tape/Make';
import { SentPage } from './tape/Sent';
import { TapePage } from './tape/Tape';
import { WishesPage } from './pages/Wishes';

export function App() {
  const page = route(location.pathname);
  if (page.name !== 'tape') document.title = PAGES[page.name]?.title ?? `${page.title} · mymixtape.fun`;
  if (page.name === '/') return <Break><PilePage /></Break>;
  const body = {
    '/make': <Break><MakePage /></Break>, '/sent': <SentPage />, tape: <TapePage id={page.tapeId!} />, '/admin': <AdminPage />,
    '/privacy': <PrivacyPage />, '/terms': <TermsPage />, '/imprint': <ImprintPage />, '/wishes': <WishesPage />, '/how-it-works': <HowPage />,
  }[page.name] ?? <section className="wrap"><h1>{page.title}</h1><p className="lede"><a href="/">Go to the pile</a></p></section>;
  return (
    <>
      {body}
      <Footer page />
    </>
  );
}
