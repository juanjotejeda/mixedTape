import { route } from './routes';

const nav = ['/', '/make', '/sent', '/t/demo', '/admin', '/privacy', '/terms', '/imprint'];

export function App() {
  const page = route(location.pathname);
  document.title = `${page.title} · mixedTape`;
  return (
    <main>
      <h1>{page.title}</h1>
      <p>{page.tapeId ? `Tape ${page.tapeId}: ` : ''}Coming soon.</p>
      <nav>
        {nav.map((href) => (
          <a key={href} href={href}>{href}</a>
        ))}
      </nav>
    </main>
  );
}
