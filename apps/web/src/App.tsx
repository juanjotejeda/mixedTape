import { AdminPage } from './admin/Admin';
import { ImprintPage, PrivacyPage, TermsPage } from './pages/Legal';
import { PilePage } from './pile/Pile';
import { route } from './routes';
import { MakePage } from './tape/Make';
import { SentPage } from './tape/Sent';
import { TapePage } from './tape/Tape';

export function App() {
  const page = route(location.pathname);
  if (page.name !== 'tape') document.title = page.name === '/' ? 'mymixtape.fun — send a song to a friend' : `${page.title} · mymixtape.fun`;
  if (page.name === '/') return <PilePage />;
  const body = {
    '/make': <MakePage />, '/sent': <SentPage />, tape: <TapePage id={page.tapeId!} />, '/admin': <AdminPage />,
    '/privacy': <PrivacyPage />, '/terms': <TermsPage />, '/imprint': <ImprintPage />,
  }[page.name] ?? <section className="wrap"><h1>{page.title}</h1><p className="lede"><a href="/">Go to the pile</a></p></section>;
  return (
    <>
      {body}
      <footer className="legal-links"><a href="/">mymixtape.fun</a> · <a href="/privacy">Privacy</a> · <a href="/terms">Terms</a> · <a href="/imprint">Legal notice</a></footer>
    </>
  );
}
