import { PilePage } from './pile/Pile';
import { route } from './routes';
import { MakePage } from './tape/Make';
import { SentPage } from './tape/Sent';
import { TapePage } from './tape/Tape';

const nav = ['/', '/privacy', '/terms', '/imprint'];

export function App() {
  const page = route(location.pathname);
  if (page.name !== 'tape') document.title = page.name === '/' ? 'mixedTape — send a song to a friend' : `${page.title} · mixedTape`;
  if (page.name === '/') return <PilePage />;
  if (page.name === '/make') return <MakePage />;
  if (page.name === '/sent') return <SentPage />;
  if (page.name === 'tape') return <TapePage id={page.tapeId!} />;
  return (
    <main>
      <h1>{page.title}</h1>
      <p>Coming soon.</p>
      <nav>{nav.map((href) => <a key={href} href={href}>{href}</a>)}</nav>
    </main>
  );
}
