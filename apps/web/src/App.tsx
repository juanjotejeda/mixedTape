import { PilePage } from './pile/Pile';
import { route } from './routes';

const nav = ['/', '/make', '/sent', '/t/demo', '/admin', '/privacy', '/terms', '/imprint'];

export function App() {
  const page = route(location.pathname);
  document.title = page.name === '/' ? 'mixedTape — send a song to a friend' : `${page.title} · mixedTape`;
  if (page.name === '/') return <PilePage />;
  return (
    <main>
      <h1>{page.title}</h1>
      <p>{page.tapeId ? `Tape ${page.tapeId}: ` : ''}Coming soon.</p>
      <nav>{nav.map((href) => <a key={href} href={href}>{href}</a>)}</nav>
    </main>
  );
}
